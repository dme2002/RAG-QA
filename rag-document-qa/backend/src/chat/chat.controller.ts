import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req, // <-- Importamos Req
} from '@nestjs/common';
import { Request } from 'express'; // <-- Importamos Request
import { ChatService } from './chat.service';
// 1. Importamos el guardia de Clerk
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { CreateSessionDto, SendMessageDto, FeedbackDto, ChatQueryDto } from './dto/chat.dto';

@Controller('chat')
// 2. Aplicamos el guardia de Clerk
@UseGuards(ClerkAuthGuard)
export class ChatController {
  constructor(private chatService: ChatService) {}

  @Post('sessions')
  @HttpCode(HttpStatus.CREATED)
  async createSession(
    @Req() req: Request, // 3. Usamos Request en lugar de CurrentUser
    @Body() createSessionDto: CreateSessionDto,
  ) {
    const userId = (req as any).user.id;
    return this.chatService.createSession(
      userId,
      createSessionDto.title,
      createSessionDto.documentIds,
    );
  }

  @Get('sessions')
  async getSessions(
    @Req() req: Request,
    @Query() query: ChatQueryDto,
  ) {
    const userId = (req as any).user.id;
    return this.chatService.findAllSessions(userId, query);
  }

  @Get('sessions/:id')
  async getSession(
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    const userId = (req as any).user.id;
    return this.chatService.findSessionById(id, userId);
  }

  @Get('sessions/:id/messages')
  async getSessionMessages(
    @Param('id') id: string,
    @Req() req: Request,
    @Query() query: ChatQueryDto,
  ) {
    const userId = (req as any).user.id;
    return this.chatService.getSessionMessages(id, userId, query);
  }

  @Post('sessions/:id/messages')
  async sendMessage(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() sendMessageDto: SendMessageDto,
  ) {
    const userId = (req as any).user.id;
    return this.chatService.sendMessage(
      id,
      userId,
      sendMessageDto.content,
      sendMessageDto.documentIds,
    );
  }

  @Post('messages/:id/feedback')
  @HttpCode(HttpStatus.OK)
  async addFeedback(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() feedbackDto: FeedbackDto,
  ) {
    const userId = (req as any).user.id;
    await this.chatService.addFeedback(
      id,
      userId,
      feedbackDto.feedback,
      feedbackDto.comment,
    );
    
    return { success: true };
  }

  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSession(
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    const userId = (req as any).user.id;
    await this.chatService.deleteSession(id, userId);
  }
}