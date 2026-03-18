import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DocumentsService } from './documents.service';
import { Document, DocumentStatus } from './entities/document.entity';
import { DocumentChunk } from './entities/document-chunk.entity';
import { VectorService } from '../vector/vector.service';

const mockDocumentRepository = () => ({
  create: jest.fn(),
  save: jest.fn(),
  findOne: jest.fn(),
  find: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
  createQueryBuilder: jest.fn(() => ({
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    select: jest.fn().mockReturnThis(),
    setParameters: jest.fn().mockReturnThis(),
    getRawOne: jest.fn().mockResolvedValue({}),
  })),
});

const mockChunkRepository = () => ({
  delete: jest.fn(),
});

const mockVectorService = () => ({
  upsertDocumentChunks: jest.fn(),
  deleteDocumentChunks: jest.fn(),
});

describe('DocumentsService', () => {
  let service: DocumentsService;
  let documentRepository: Repository<Document>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsService,
        {
          provide: getRepositoryToken(Document),
          useFactory: mockDocumentRepository,
        },
        {
          provide: getRepositoryToken(DocumentChunk),
          useFactory: mockChunkRepository,
        },
        {
          provide: VectorService,
          useFactory: mockVectorService,
        },
      ],
    }).compile();

    service = module.get<DocumentsService>(DocumentsService);
    documentRepository = module.get<Repository<Document>>(getRepositoryToken(Document));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a document and queue for processing', async () => {
      const userId = 'user_123';
      const file = {
        filename: 'test.pdf',
        originalname: 'test.pdf',
        mimetype: 'application/pdf',
        size: 1024,
        path: '/uploads/test.pdf',
      } as Express.Multer.File;

      const expectedDocument = {
        id: 'doc_123',
        userId,
        filename: file.filename,
        originalName: file.originalname,
        fileType: 'pdf',
        fileSize: file.size,
        filePath: file.path,
        status: DocumentStatus.PENDING,
      };

      jest.spyOn(documentRepository, 'create').mockReturnValue(expectedDocument as any);
      jest.spyOn(documentRepository, 'save').mockResolvedValue(expectedDocument as any);

      const result = await service.create(userId, file, file.originalname);

      expect(result).toEqual(expectedDocument);
      expect(documentRepository.create).toHaveBeenCalled();
      expect(documentRepository.save).toHaveBeenCalled();
    });
  });
});