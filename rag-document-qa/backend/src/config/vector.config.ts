import { registerAs } from '@nestjs/config';

export default registerAs('vector', () => ({
  pinecone: {
    apiKey: process.env.PINECONE_API_KEY,
    environment: process.env.PINECONE_ENVIRONMENT || 'gcp-starter',
    indexName: process.env.PINECONE_INDEX_NAME || 'rag-documents',
    dimension: parseInt(process.env.VECTOR_DIMENSION || '1536', 10),
  },
}));

export interface VectorConfig {
  pinecone: {
    apiKey: string;
    environment: string;
    indexName: string;
    dimension: number;
  };
}