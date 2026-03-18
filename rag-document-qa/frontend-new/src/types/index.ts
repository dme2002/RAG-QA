export interface User {
  id: string;
  clerkId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: 'user' | 'admin';
  createdAt: string;
}

export interface Document {
  id: string;
  filename: string;
  originalName: string;
  fileType: 'pdf' | 'docx' | 'txt';
  fileSize: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  pageCount?: number;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatSession {
  id: string;
  title: string;
  documentIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  sources?: Source[];
  metadata?: {
    tokensUsed?: number;
    processingTime?: number;
    model?: string;
    temperature?: number;
    isCached?: boolean;
  };
  feedback?: 'like' | 'dislike';
  feedbackComment?: string;
  createdAt: string;
}

export interface Source {
  documentId: string;
  documentName: string;
  chunkIndex: number;
  content: string;
  relevanceScore: number;
}

export interface SendMessageResponse {
  content: string;
  sources: Source[];
  metadata: {
    tokensUsed: number;
    processingTime: number;
    model: string;
    temperature: number;
  };
}

export interface DocumentStats {
  total: number;
  completed: number;
  processing: number;
  failed: number;
  totalsize: number;
}