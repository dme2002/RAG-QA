import { IsString, IsUUID, IsOptional, IsArray, IsEnum } from 'class-validator';
import { FeedbackType } from '../entities/chat-message.entity';

export class CreateSessionDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  documentIds?: string[];
}

export class SendMessageDto {
  @IsString()
  content: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  documentIds?: string[];
}

export class FeedbackDto {
  @IsEnum(FeedbackType)
  feedback: FeedbackType;

  @IsString()
  @IsOptional()
  comment?: string;
}

export class ChatQueryDto {
  @IsOptional()
  page?: number;

  @IsOptional()
  limit?: number;
}