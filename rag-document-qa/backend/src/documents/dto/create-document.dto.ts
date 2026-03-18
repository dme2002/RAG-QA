import { IsString, IsOptional, IsUUID, IsArray } from 'class-validator';

export class CreateDocumentDto {
  @IsString()
  filename: string;

  @IsString()
  originalName: string;

  @IsString()
  fileType: string;

  @IsString()
  filePath: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  documentIds?: string[];
}

export class DocumentQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  page?: number;

  @IsOptional()
  limit?: number;
}