import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { ChatSession } from './chat-session.entity';

export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  SYSTEM = 'system',
}

export enum FeedbackType {
  LIKE = 'like',
  DISLIKE = 'dislike',
}

@Entity('chat_messages')
export class ChatMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  @Index()
  sessionId: string;

  @Column()
  @Index()
  userId: string;

  @Column({
    type: 'enum',
    enum: MessageRole,
  })
  role: MessageRole;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'jsonb', nullable: true })
  sources: Array<{
    documentId: string;
    documentName: string;
    chunkIndex: number;
    content: string;
    relevanceScore: number;
  }>;

  @Column({ type: 'jsonb', nullable: true })
  metadata: {
    tokensUsed?: number;
    processingTime?: number;
    model?: string;
    temperature?: number;
  };

  @Column({
    type: 'enum',
    enum: FeedbackType,
    nullable: true,
  })
  feedback: FeedbackType;

  @Column({ type: 'text', nullable: true })
  feedbackComment: string;

  @Column({ type: 'boolean', default: false })
  isCached: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @ManyToOne(() => ChatSession, (session) => session.messages)
  @JoinColumn({ name: 'sessionId' })
  session: ChatSession;
}