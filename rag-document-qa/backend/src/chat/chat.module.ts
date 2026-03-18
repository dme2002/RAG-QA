import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { JwtModule } from '@nestjs/jwt';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { ChatSession } from './entities/chat-session.entity';
import { ChatMessage } from './entities/chat-message.entity';
import { VectorModule } from '../vector/vector.module';
import { DocumentsModule } from '../documents/documents.module';

// 1. Importamos el módulo de usuarios aquí
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ChatSession, ChatMessage]),
    BullModule.registerQueue({
      name: 'chat-processing',
    }),
    VectorModule,
    DocumentsModule,
    JwtModule,
    // 2. Lo agregamos al arreglo de imports
    UsersModule, 
  ],
  controllers: [ChatController],
  providers: [ChatService],
  exports: [ChatService],
})
export class ChatModule {}