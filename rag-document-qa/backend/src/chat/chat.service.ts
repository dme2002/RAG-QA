import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { OpenAI } from 'openai';
import Redis from 'ioredis';
import { ChatSession } from './entities/chat-session.entity';
import { ChatMessage, MessageRole, FeedbackType } from './entities/chat-message.entity';
import { VectorService } from '../vector/vector.service';
import { DocumentsService } from '../documents/documents.service';

export interface ChatResponse {
  content: string;
  sources: Array<{
    documentId: string;
    documentName: string;
    chunkIndex: number;
    content: string;
    relevanceScore: number;
  }>;
  metadata: {
    tokensUsed: number;
    processingTime: number;
    model: string;
    temperature: number;
  };
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);
  private openai: OpenAI;
  private redis: Redis;

  constructor(
    @InjectRepository(ChatSession)
    private sessionRepository: Repository<ChatSession>,
    @InjectRepository(ChatMessage)
    private messageRepository: Repository<ChatMessage>,
    private vectorService: VectorService,
    private documentsService: DocumentsService,
    private configService: ConfigService,
  ) {
    this.openai = new OpenAI({
      apiKey: this.configService.get<string>('ai.openai.apiKey'),
    });

    // Initialize Redis for caching
    const redisHost = this.configService.get<string>('REDIS_HOST', 'localhost');
    const redisPort = this.configService.get<number>('REDIS_PORT', 6379);
    this.redis = new Redis({
      host: redisHost,
      port: redisPort,
    });
  }

  async createSession(userId: string, title?: string, documentIds?: string[]): Promise<ChatSession> {
    const session = this.sessionRepository.create({
      userId,
      title: title || 'New Chat',
      documentIds: documentIds || [],
    });

    return this.sessionRepository.save(session);
  }

  async findAllSessions(userId: string, query?: any): Promise<{ sessions: ChatSession[]; total: number }> {
    const { page = 1, limit = 20 } = query || {};

    const [sessions, total] = await this.sessionRepository.findAndCount({
      where: { userId },
      order: { updatedAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { sessions, total };
  }

  async findSessionById(id: string, userId: string): Promise<ChatSession> {
    const session = await this.sessionRepository.findOne({
      where: { id, userId },
      relations: ['messages'],
    });

    if (!session) {
      throw new NotFoundException('Chat session not found');
    }

    return session;
  }

  async getSessionMessages(sessionId: string, userId: string, query?: any): Promise<{ messages: ChatMessage[]; total: number }> {
    const { page = 1, limit = 50 } = query || {};

    // Verify session belongs to user
    await this.findSessionById(sessionId, userId);

    const [messages, total] = await this.messageRepository.findAndCount({
      where: { sessionId, userId },
      order: { createdAt: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { messages, total };
  }

  async sendMessage(
    sessionId: string,
    userId: string,
    content: string,
    documentIds?: string[],
  ): Promise<ChatResponse> {
    const startTime = Date.now();

    // Get session
    const session = await this.findSessionById(sessionId, userId);

    // Determine which documents to search
    const docsToSearch = documentIds || session.documentIds || [];

    // Check cache first
    const cacheKey = this.generateCacheKey(content, docsToSearch);
    const cachedResponse = await this.getCachedResponse(cacheKey);
    
    if (cachedResponse) {
      this.logger.log('Returning cached response');
      
      // Save user message
      await this.saveMessage(sessionId, userId, MessageRole.USER, content);
      
      // Save assistant message with cache flag
      await this.saveMessage(
        sessionId,
        userId,
        MessageRole.ASSISTANT,
        cachedResponse.content,
        cachedResponse.sources,
        { ...cachedResponse.metadata, isCached: true },
      );

      return cachedResponse;
    }

    // Save user message
    await this.saveMessage(sessionId, userId, MessageRole.USER, content);

    // Get conversation history
    const history = await this.getConversationHistory(sessionId, userId);

    // Retrieve relevant chunks
    const relevantChunks = await this.vectorService.searchSimilarChunks(
      userId,
      content,
      docsToSearch,
      this.configService.get<number>('ai.retrieval.topK', 5),
    );

    // Filter by similarity threshold
    const similarityThreshold = this.configService.get<number>('ai.retrieval.similarityThreshold', 0.7);
    const filteredChunks = relevantChunks.filter(chunk => chunk.score >= similarityThreshold);

    // Build context from chunks
    const context = this.buildContext(filteredChunks);

    // Generate response using OpenAI
    const response = await this.generateResponse(content, context, history);

    // Prepare sources
    const sources = filteredChunks.map(chunk => ({
      documentId: chunk.metadata.documentId,
      documentName: chunk.metadata.documentName,
      chunkIndex: chunk.metadata.chunkIndex,
      content: chunk.content.substring(0, 500) + (chunk.content.length > 500 ? '...' : ''),
      relevanceScore: chunk.score,
    }));

    const processingTime = Date.now() - startTime;

    const chatResponse: ChatResponse = {
      content: response.content,
      sources,
      metadata: {
        tokensUsed: response.tokensUsed,
        processingTime,
        model: this.configService.get<string>('ai.openai.model') as string,
temperature: this.configService.get<number>('ai.openai.temperature') as number,
      },
    };

    // Cache the response
    await this.cacheResponse(cacheKey, chatResponse);

    // Save assistant message
    await this.saveMessage(
      sessionId,
      userId,
      MessageRole.ASSISTANT,
      chatResponse.content,
      sources,
      chatResponse.metadata,
    );

    // Update session timestamp
    await this.sessionRepository.update(sessionId, { updatedAt: new Date() });

    return chatResponse;
  }

  async addFeedback(
    messageId: string,
    userId: string,
    feedback: FeedbackType,
    comment?: string,
  ): Promise<void> {
    const message = await this.messageRepository.findOne({
      where: { id: messageId, userId },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    await this.messageRepository.update(messageId, {
      feedback,
      feedbackComment: comment,
    });
  }

  async deleteSession(id: string, userId: string): Promise<void> {
    const session = await this.findSessionById(id, userId);

    // Delete all messages
    await this.messageRepository.delete({ sessionId: id });

    // Delete session
    await this.sessionRepository.remove(session);
  }

  private async saveMessage(
    sessionId: string,
    userId: string,
    role: MessageRole,
    content: string,
    sources?: any[],
    metadata?: any,
  ): Promise<ChatMessage> {
    const message = this.messageRepository.create({
      sessionId,
      userId,
      role,
      content,
      sources,
      metadata,
    });

    return this.messageRepository.save(message);
  }

  private async getConversationHistory(
    sessionId: string,
    userId: string,
    limit: number = 10,
  ): Promise<Array<{ role: string; content: string }>> {
    const messages = await this.messageRepository.find({
      where: { sessionId, userId },
      order: { createdAt: 'DESC' },
      take: limit,
    });

    return messages
      .reverse()
      .map(msg => ({
        role: msg.role,
        content: msg.content,
      }));
  }

  private buildContext(chunks: any[]): string {
    if (chunks.length === 0) {
      return '';
    }

    return chunks
      .map((chunk, index) => `[${index + 1}] From "${chunk.metadata.documentName}":\n${chunk.content}`)
      .join('\n\n---\n\n');
  }

  private async generateResponse(
    question: string,
    context: string,
    history: Array<{ role: string; content: string }>,
  ): Promise<{ content: string; tokensUsed: number }> {
    const model = this.configService.get<string>('ai.openai.model');
    const temperature = this.configService.get<number>('ai.openai.temperature');
    const maxTokens = this.configService.get<number>('ai.openai.maxTokens');

    const systemPrompt = `You are a helpful AI assistant that answers questions based on the provided documents.
    
IMPORTANT RULES:
1. Answer ONLY based on the provided context from documents.
2. If the context doesn't contain enough information, say "I don't have enough information in the provided documents to answer this question."
3. Always cite your sources using the format [1], [2], etc., referring to the context markers.
4. Be concise but thorough in your answers.
5. If asked about something not in the documents, clearly state that it's not mentioned in the uploaded documents.
6. Do not make up or infer information that is not explicitly stated in the documents.

Context from documents:
${context || 'No relevant documents found.'}`;

    const messages: any[] = [
      { role: 'system', content: systemPrompt },
      ...history.map(msg => ({
        role: msg.role,
        content: msg.content,
      })),
      { role: 'user', content: question },
    ];

    const completion = await this.openai.chat.completions.create({
  model: model as any,
  messages: messages as any,
  temperature: temperature as number,
  max_tokens: maxTokens as number,
});

    return {
      content: completion.choices[0]?.message?.content || '',
      tokensUsed: completion.usage?.total_tokens || 0,
    };
  }

  private generateCacheKey(query: string, documentIds: string[]): string {
    const crypto = require('crypto');
    const data = JSON.stringify({ query, documentIds: documentIds.sort() });
    return `chat:response:${crypto.createHash('md5').update(data).digest('hex')}`;
  }

  private async getCachedResponse(key: string): Promise<ChatResponse | null> {
    try {
      const cached = await this.redis.get(key);
      if (cached) {
        return JSON.parse(cached);
      }
      return null;
    } catch (error) {
      this.logger.error('Error getting cached response:', error);
      return null;
    }
  }

  private async cacheResponse(key: string, response: ChatResponse): Promise<void> {
    try {
      // Cache for 1 hour
      await this.redis.setex(key, 3600, JSON.stringify(response));
    } catch (error) {
      this.logger.error('Error caching response:', error);
    }
  }
}