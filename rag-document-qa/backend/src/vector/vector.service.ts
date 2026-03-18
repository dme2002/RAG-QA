import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pinecone } from '@pinecone-database/pinecone';
import { OpenAIEmbeddings } from '@langchain/openai';

interface ChunkData {
  id: string;
  content: string;
  metadata: Record<string, any>;
}

interface SearchResult {
  id: string;
  content: string;
  score: number;
  metadata: Record<string, any>;
}

@Injectable()
export class VectorService implements OnModuleInit {
  private readonly logger = new Logger(VectorService.name);
  private pinecone: Pinecone;
  private embeddings: OpenAIEmbeddings;
  private index: any;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    await this.initializePinecone();
  }

  private async initializePinecone() {
    try {
      const apiKey = this.configService.get<string>('vector.pinecone.apiKey');
      const indexName = this.configService.get<string>('vector.pinecone.indexName');

      if (!apiKey) {
        this.logger.warn('Pinecone API key not configured. Vector search will be disabled.');
        return;
      }

      this.pinecone = new Pinecone({ apiKey });
      this.index = this.pinecone.index(indexName || '');

      // Initialize OpenAI embeddings
      const openaiApiKey = this.configService.get<string>('ai.openai.apiKey');
      this.embeddings = new OpenAIEmbeddings({
        openAIApiKey: openaiApiKey,
        modelName: this.configService.get<string>('ai.openai.embeddingModel'),
      });

      this.logger.log('Pinecone initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize Pinecone:', error);
      throw error;
    }
  }

  async upsertDocumentChunks(
    userId: string,
    documentId: string,
    chunks: ChunkData[],
  ): Promise<void> {
    if (!this.index) {
      throw new Error('Pinecone not initialized');
    }

    try {
      // Generate embeddings for all chunks
      const texts = chunks.map(chunk => chunk.content);
      const vectors = await this.embeddings.embedDocuments(texts);

      // Prepare records for Pinecone
      const records = chunks.map((chunk, index) => ({
        id: chunk.id,
        values: vectors[index],
        metadata: {
          ...chunk.metadata,
          userId,
          documentId,
          content: chunk.content,
        },
      }));

      // Upsert in batches of 100
      const batchSize = 100;
      for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize);
        await this.index.upsert(batch);
      }

      this.logger.log(`Upserted ${chunks.length} chunks for document ${documentId}`);
    } catch (error) {
      this.logger.error('Error upserting chunks:', error);
      throw error;
    }
  }

  async searchSimilarChunks(
    userId: string,
    query: string,
    documentIds: string[],
    topK: number = 5,
  ): Promise<SearchResult[]> {
    if (!this.index) {
      throw new Error('Pinecone not initialized');
    }

    try {
      // Generate embedding for query
      const queryEmbedding = await this.embeddings.embedQuery(query);

      // Search in Pinecone
      const filter: any = { userId };
      
      if (documentIds && documentIds.length > 0) {
        filter.documentId = { $in: documentIds };
      }

      const results = await this.index.query({
        vector: queryEmbedding,
        topK,
        filter,
        includeMetadata: true,
      });

      return results.matches.map((match: any) => ({
        id: match.id,
        content: match.metadata?.content || '',
        score: match.score,
        metadata: {
          documentId: match.metadata?.documentId,
          documentName: match.metadata?.documentName,
          chunkIndex: match.metadata?.chunkIndex,
          startPosition: match.metadata?.startPosition,
          endPosition: match.metadata?.endPosition,
        },
      }));
    } catch (error) {
      this.logger.error('Error searching similar chunks:', error);
      throw error;
    }
  }

  async deleteDocumentChunks(documentId: string): Promise<void> {
    if (!this.index) {
      throw new Error('Pinecone not initialized');
    }

    try {
      // Delete all chunks for this document
      await this.index.deleteMany({
        documentId: { $eq: documentId },
      });

      this.logger.log(`Deleted chunks for document ${documentId}`);
    } catch (error) {
      this.logger.error('Error deleting chunks:', error);
      throw error;
    }
  }

  async deleteUserChunks(userId: string): Promise<void> {
    if (!this.index) {
      throw new Error('Pinecone not initialized');
    }

    try {
      await this.index.deleteMany({
        userId: { $eq: userId },
      });

      this.logger.log(`Deleted all chunks for user ${userId}`);
    } catch (error) {
      this.logger.error('Error deleting user chunks:', error);
      throw error;
    }
  }
}