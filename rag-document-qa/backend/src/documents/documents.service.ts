import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import * as fs from 'fs';
import * as path from 'path';
import { Document, DocumentStatus, DocumentType } from './entities/document.entity';
import { DocumentChunk } from './entities/document-chunk.entity';

@Injectable()
export class DocumentsService {
  constructor(
    @InjectRepository(Document)
    private documentRepository: Repository<Document>,
    @InjectRepository(DocumentChunk)
    private chunkRepository: Repository<DocumentChunk>,
    @InjectQueue('document-processing')
    private documentQueue: Queue,
  ) {}

  async create(
    userId: string,
    file: Express.Multer.File,
    originalName: string,
  ): Promise<Document> {
    const fileExtension = path.extname(originalName).toLowerCase();
    let fileType: DocumentType;

    switch (fileExtension) {
      case '.pdf':
        fileType = DocumentType.PDF;
        break;
      case '.docx':
      case '.doc':
        fileType = DocumentType.DOCX;
        break;
      case '.txt':
        fileType = DocumentType.TXT;
        break;
      default:
        throw new BadRequestException(`Unsupported file type: ${fileExtension}`);
    }

    const document = this.documentRepository.create({
      userId,
      filename: file.filename,
      originalName,
      fileType,
      fileSize: file.size,
      filePath: file.path,
      status: DocumentStatus.PENDING,
    });

    const savedDocument = await this.documentRepository.save(document);

    // Queue document for processing
    await this.documentQueue.add('process', {
      documentId: savedDocument.id,
      userId,
    }, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });

    return savedDocument;
  }

  async findAll(userId: string, query?: any): Promise<{ documents: Document[]; total: number }> {
    const { page = 1, limit = 10, search, status } = query || {};

    const queryBuilder = this.documentRepository.createQueryBuilder('document')
      .where('document.userId = :userId', { userId });

    if (search) {
      queryBuilder.andWhere(
        '(document.originalName ILIKE :search OR document.content ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (status) {
      queryBuilder.andWhere('document.status = :status', { status });
    }

    const [documents, total] = await queryBuilder
      .orderBy('document.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { documents, total };
  }

  async findOne(id: string, userId: string): Promise<Document> {
    const document = await this.documentRepository.findOne({
      where: { id, userId },
      relations: ['chunks'],
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    return document;
  }

  async findByIds(ids: string[], userId: string): Promise<Document[]> {
    return this.documentRepository.find({
      where: {
        id: ids as any,
        userId,
      },
    });
  }

  async updateStatus(
    id: string,
    status: DocumentStatus,
    errorMessage?: string,
  ): Promise<void> {
    await this.documentRepository.update(id, {
      status,
      errorMessage,
    });
  }

  async updateContent(id: string, content: string, pageCount?: number): Promise<void> {
    await this.documentRepository.update(id, {
      content,
      pageCount,
    });
  }

  async remove(id: string, userId: string): Promise<void> {
    const document = await this.findOne(id, userId);

    // Delete file from disk
    if (fs.existsSync(document.filePath)) {
      fs.unlinkSync(document.filePath);
    }

    // Delete chunks from database
    await this.chunkRepository.delete({ documentId: id });

    // Delete document
    await this.documentRepository.remove(document);
  }

  async getDocumentStats(userId: string): Promise<any> {
    const stats = await this.documentRepository
      .createQueryBuilder('document')
      .where('document.userId = :userId', { userId })
      .select([
        'COUNT(*) as total',
        'SUM(CASE WHEN document.status = :completed THEN 1 ELSE 0 END) as completed',
        'SUM(CASE WHEN document.status = :processing THEN 1 ELSE 0 END) as processing',
        'SUM(CASE WHEN document.status = :failed THEN 1 ELSE 0 END) as failed',
        'SUM(document.fileSize) as totalSize',
      ])
      .setParameters({
        completed: DocumentStatus.COMPLETED,
        processing: DocumentStatus.PROCESSING,
        failed: DocumentStatus.FAILED,
      })
      .getRawOne();

    return stats;
  }
}