import { registerAs } from '@nestjs/config';

export default registerAs('ai', () => ({
  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
    embeddingModel: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
    maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS || '2000', 10),
temperature: parseFloat(process.env.OPENAI_TEMPERATURE || '0.1'),
  },
  chunking: {
   chunkSize: parseInt(process.env.CHUNK_SIZE || '1000', 10),
chunkOverlap: parseInt(process.env.CHUNK_OVERLAP || '200', 10),
  },
  retrieval: {
    topK: parseInt(process.env.RETRIEVAL_TOP_K || '5', 10),
similarityThreshold: parseFloat(process.env.SIMILARITY_THRESHOLD || '0.7'),
  },
}));

export interface AIConfig {
  openai: {
    apiKey: string;
    model: string;
    embeddingModel: string;
    maxTokens: number;
    temperature: number;
  };
  chunking: {
    chunkSize: number;
    chunkOverlap: number;
  };
  retrieval: {
    topK: number;
    similarityThreshold: number;
  };
}