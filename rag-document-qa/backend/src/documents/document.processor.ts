import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import * as pdfParse from 'pdf-parse';
import * as mammoth from 'mammoth';
import { Document, DocumentStatus, DocumentType } from './entities/document.entity';
import { DocumentChunk } from './entities/document-chunk.entity';
import { VectorService } from '../vector/vector.service';

interface ProcessDocumentJob {
  documentId: string;
  userId: string;
}

@Processor('document-processing')
export class DocumentProcessor {
  private readonly logger = new Logger(DocumentProcessor.name);

  constructor(
    @InjectRepository(Document)
    private documentRepository: Repository<Document>,
    @InjectRepository(DocumentChunk)
    private chunkRepository: Repository<DocumentChunk>,
    private vectorService: VectorService,
    private configService: ConfigService,
  ) {}

  @Process('process')
  async processDocument(job: Job<ProcessDocumentJob>) {
    const { documentId, userId } = job.data;
    
    this.logger.log(`Processing document ${documentId} for user ${userId}`);

    try {
      const document = await this.documentRepository.findOne({
        where: { id: documentId },
      });

      if (!document) {
        throw new Error('Document not found');
      }

      // Update status to processing
      await this.documentRepository.update(documentId, {
        status: DocumentStatus.PROCESSING,
      });

      // Extract text from document
      const { content, pageCount } = await this.extractText(document);

      // Update document with extracted content
      await this.documentRepository.update(documentId, {
        content,
        pageCount,
      });

      // Chunk the content
      const chunks = this.chunkContent(content);

      // Save chunks and generate embeddings
      await this.processChunks(documentId, userId, chunks, document.originalName);

      // Update status to completed
      await this.documentRepository.update(documentId, {
        status: DocumentStatus.COMPLETED,
      });

      this.logger.log(`Document ${documentId} processed successfully`);

      return { success: true, chunks: chunks.length };
    } catch (error) {
      this.logger.error(`Error processing document ${documentId}:`, error);

      await this.documentRepository.update(documentId, {
        status: DocumentStatus.FAILED,
        errorMessage: error.message,
      });

      throw error;
    }
  }

  private async extractText(document: Document): Promise<{ content: string; pageCount: number }> {
    const fileBuffer = fs.readFileSync(document.filePath);
    let result;

    switch (document.fileType) {
      case DocumentType.PDF:
        result = await this.extractPdfText(fileBuffer);
        break;
      case DocumentType.DOCX:
        result = await this.extractDocxText(fileBuffer);
        break;
      case DocumentType.TXT:
        result = {
          content: fileBuffer.toString('utf-8'),
          pageCount: 1,
        };
        break;
      default:
        throw new Error(`Unsupported file type: ${document.fileType}`);
    }
    
    // Postgres doesn't allow null bytes (\u0000) in text fields
    result.content = result.content.replace(/\0/g, '');
    return result;
  }

  private async extractPdfText(buffer: Buffer): Promise<{ content: string; pageCount: number }> {
    const data = await pdfParse(buffer);
    return {
      content: data.text,
      pageCount: data.numpages,
    };
  }

  private async extractDocxText(buffer: Buffer): Promise<{ content: string; pageCount: number }> {
    const result = await mammoth.extractRawText({ buffer });
    // Estimate page count (rough approximation: ~500 words per page)
    const wordCount = result.value.split(/\s+/).length;
    const pageCount = Math.max(1, Math.ceil(wordCount / 500));
    
    return {
      content: result.value,
      pageCount,
    };
  }

  private chunkContent(content: string): Array<{ text: string; start: number; end: number }> {
    const chunkSize = this.configService.get<number>('ai.chunking.chunkSize', 1000);
    const chunkOverlap = this.configService.get<number>('ai.chunking.chunkOverlap', 200);

    const chunks: Array<{ text: string; start: number; end: number }> = [];
    const sentences = content.split(/(?<=[.!?])\s+/);
    
    let currentChunk = '';
    let currentStart = 0;
    let position = 0;

    for (const sentence of sentences) {
      if (currentChunk.length + sentence.length > chunkSize) {
        if (currentChunk) {
          chunks.push({
            text: currentChunk.trim(),
            start: currentStart,
            end: position,
          });
        }
        
        // Start new chunk with overlap
        const words = currentChunk.split(' ');
        const overlapWords = words.slice(-Math.floor(chunkOverlap / 5));
        currentChunk = overlapWords.join(' ') + ' ' + sentence;
        currentStart = position - currentChunk.length + sentence.length;
      } else {
        currentChunk += ' ' + sentence;
      }
      
      position += sentence.length + 1;
    }

    // Add remaining content
    if (currentChunk.trim()) {
      chunks.push({
        text: currentChunk.trim(),
        start: currentStart,
        end: position,
      });
    }

    return chunks;
  }

  private async processChunks(
    documentId: string,
    userId: string,
    chunks: Array<{ text: string; start: number; end: number }>,
    documentName: string,
  ): Promise<void> {
    const chunkEntities: DocumentChunk[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      
      const chunkEntity = this.chunkRepository.create({
        documentId,
        userId,
        content: chunk.text,
        chunkIndex: i,
        startPosition: chunk.start,
        endPosition: chunk.end,
        vectorId: `${documentId}_${i}`,
        metadata: {
          documentName,
          chunkIndex: i,
        },
      });

      chunkEntities.push(chunkEntity);
    }

    // Save chunks to database
    await this.chunkRepository.save(chunkEntities);

    // Generate and store embeddings
    await this.vectorService.upsertDocumentChunks(
      userId,
      documentId,
      chunks.map((chunk, index) => ({
        id: `${documentId}_${index}`,
        content: chunk.text,
        metadata: {
          documentId,
          documentName,
          chunkIndex: index,
          startPosition: chunk.start,
          endPosition: chunk.end,
        },
      }),
    ));
  }
}