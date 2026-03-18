import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Body,
  HttpCode,
  HttpStatus,
  BadRequestException,
  Res,
  Req,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response, Request } from 'express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { DocumentsService } from './documents.service';
// 1. IMPORTANTE: Cambiamos el import al ClerkAuthGuard
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { DocumentQueryDto } from './dto/create-document.dto';

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

@Controller('documents')
// 2. Aplicamos el nuevo guardia a todo el controlador
@UseGuards(ClerkAuthGuard)
export class DocumentsController {
  constructor(private documentsService: DocumentsService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/documents',
        filename: (req, file, callback) => {
          const uniqueName = `${uuidv4()}${extname(file.originalname)}`;
          callback(null, uniqueName);
        },
      }),
      fileFilter: (req, file, callback) => {
        if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
          return callback(
            new BadRequestException(
              `Invalid file type. Allowed types: PDF, DOCX, TXT`,
            ),
            false,
          );
        }
        callback(null, true);
      },
      limits: {
        fileSize: MAX_FILE_SIZE,
      },
    }),
  )
  async uploadFile(
    // 3. Obtenemos el usuario directamente del Request (inyectado por ClerkAuthGuard)
    @Req() req: Request,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const user = (req as any).user;

    const document = await this.documentsService.create(
      user.id, // Pasamos el ID del usuario
      file,
      file.originalname,
    );

    return {
      success: true,
      document: {
        id: document.id,
        filename: document.originalName,
        status: document.status,
        createdAt: document.createdAt,
      },
    };
  }

  @Get()
  async findAll(
    @Req() req: Request,
    @Query() query: DocumentQueryDto,
  ) {
    const user = (req as any).user;
    return this.documentsService.findAll(user.id, query);
  }

  @Get('stats')
  async getStats(@Req() req: Request) {
    const user = (req as any).user;
    return this.documentsService.getDocumentStats(user.id);
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    const user = (req as any).user;
    return this.documentsService.findOne(id, user.id);
  }

  @Get(':id/download')
  async download(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const user = (req as any).user;
    const document = await this.documentsService.findOne(id, user.id);
    
    res.download(document.filePath, document.originalName);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    const user = (req as any).user;
    await this.documentsService.remove(id, user.id);
  }
}