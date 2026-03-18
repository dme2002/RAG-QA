# RAG Document Q&A

A production-ready **Retrieval-Augmented Generation (RAG)** application that allows users to upload documents (PDF, DOCX, TXT) and ask questions about their content using AI-powered semantic search.

![Architecture](docs/architecture.png)

## Features

### Core Functionality
- **Document Upload**: Support for PDF, DOCX, and TXT files
- **AI-Powered Q&A**: Ask questions and get accurate answers based on document content
- **Semantic Search**: Vector-based document retrieval using embeddings
- **Source Citations**: Every answer includes references to source documents
- **Multi-Document Support**: Query across multiple documents simultaneously

### Advanced Features
- **Real-time Chat Interface**: Modern chat UI with message history
- **Document Management**: Upload, organize, and delete documents
- **Feedback System**: Like/dislike responses to improve quality
- **Response Caching**: Redis-based caching for faster responses
- **Processing Queue**: Bull queue for handling large documents
- **User Authentication**: Secure auth with Clerk

### Security & Performance
- JWT-based authentication
- Rate limiting with Throttler
- Input sanitization and validation
- Row-level security (users only access their own data)
- Docker containerization
- Horizontal scalability support

## Tech Stack

### Backend
- **Framework**: NestJS (Node.js)
- **Database**: PostgreSQL with TypeORM
- **Vector DB**: Pinecone
- **Queue**: Bull (Redis)
- **Cache**: Redis
- **AI**: OpenAI GPT-4 + Embeddings
- **Auth**: Clerk

### Frontend
- **Framework**: React + Vite + TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui + Radix UI
- **State Management**: Zustand
- **Auth**: Clerk React
- **HTTP Client**: Axios

### Infrastructure
- **Containerization**: Docker + Docker Compose
- **Reverse Proxy**: Nginx
- **Process Management**: PM2 (production)

## Quick Start

### Prerequisites
- Node.js 20+
- Docker & Docker Compose
- OpenAI API key
- Pinecone account
- Clerk account

### 1. Clone and Install

```bash
git clone <repository-url>
cd rag-document-qa
make install
```

### 2. Environment Setup

Create `.env` files:

**Backend** (`backend/.env`):
```env
NODE_ENV=development
PORT=3001

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=password
DB_DATABASE=rag_document_qa

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# OpenAI
OPENAI_API_KEY=sk-...

# Pinecone
PINECONE_API_KEY=...
PINECONE_INDEX_NAME=rag-documents

# Clerk
CLERK_SECRET_KEY=sk_test_...
```

**Frontend** (`frontend-new/.env`):
```env
VITE_API_URL=http://localhost:3001/api/v1
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
```

### 3. Start Development Environment

```bash
# Start databases (PostgreSQL + Redis)
make dev-db

# Start backend and frontend
make dev
```

Or start services individually:

```bash
# Terminal 1: Backend
cd backend && npm run start:dev

# Terminal 2: Frontend
cd frontend-new && npm run dev
```

### 4. Docker Deployment

```bash
# Production deployment
make docker-up

# View logs
make docker-logs

# Stop services
make docker-down
```

## Architecture

### System Architecture

```
┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│   Frontend  │──────▶   Nginx     │──────▶   Backend   │
│  (React)    │      │  (Proxy)    │      │  (NestJS)   │
└─────────────┘      └─────────────┘      └──────┬──────┘
                                                  │
                       ┌──────────────────────────┼──────────┐
                       │                          │          │
                       ▼                          ▼          ▼
                ┌─────────────┐           ┌─────────────┐ ┌────────┐
                │  PostgreSQL │           │   Redis     │ │Pinecone│
                │  (Metadata) │           │(Cache/Queue)│ │(Vector)│
                └─────────────┘           └─────────────┘ └────────┘
```

### RAG Pipeline

1. **Document Ingestion**
   - User uploads document (PDF/DOCX/TXT)
   - Document parsed and text extracted
   - Text chunked with overlap

2. **Embedding Generation**
   - Chunks sent to OpenAI Embedding API
   - Vectors stored in Pinecone
   - Metadata preserved for retrieval

3. **Query Processing**
   - User question converted to embedding
   - Semantic search in Pinecone
   - Top-K relevant chunks retrieved

4. **Response Generation**
   - Context + question sent to GPT-4
   - Response generated with citations
   - Sources highlighted to user

## API Endpoints

### Authentication
```
POST /api/v1/auth/sync          # Sync Clerk user with backend
```

### Documents
```
GET    /api/v1/documents              # List user documents
POST   /api/v1/documents/upload       # Upload new document
GET    /api/v1/documents/:id          # Get document details
DELETE /api/v1/documents/:id          # Delete document
GET    /api/v1/documents/stats        # Get document statistics
```

### Chat
```
GET    /api/v1/chat/sessions              # List chat sessions
POST   /api/v1/chat/sessions              # Create new session
GET    /api/v1/chat/sessions/:id          # Get session details
DELETE /api/v1/chat/sessions/:id          # Delete session
GET    /api/v1/chat/sessions/:id/messages # Get session messages
POST   /api/v1/chat/sessions/:id/messages # Send message
POST   /api/v1/chat/messages/:id/feedback # Add feedback
```

## Project Structure

```
rag-document-qa/
├── backend/                    # NestJS Backend
│   ├── src/
│   │   ├── auth/              # Authentication module
│   │   ├── chat/              # Chat & RAG pipeline
│   │   ├── documents/         # Document processing
│   │   ├── users/             # User management
│   │   ├── vector/            # Vector DB integration
│   │   └── common/            # Shared utilities
│   ├── uploads/               # Uploaded files storage
│   └── Dockerfile
├── frontend-new/              # React Frontend
│   ├── src/
│   │   ├── components/        # UI components
│   │   ├── hooks/             # Custom React hooks
│   │   ├── services/          # API services
│   │   └── types/             # TypeScript types
│   └── Dockerfile
├── infra/                     # Infrastructure
│   ├── docker-compose.yml     # Production stack
│   └── docker-compose.dev.yml # Development DBs
└── docs/                      # Documentation
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment mode | `development` |
| `PORT` | Backend port | `3001` |
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `REDIS_HOST` | Redis host | `localhost` |
| `OPENAI_API_KEY` | OpenAI API key | - |
| `PINECONE_API_KEY` | Pinecone API key | - |
| `CLERK_SECRET_KEY` | Clerk secret key | - |

### Chunking Configuration

| Variable | Description | Default |
|----------|-------------|---------|
| `CHUNK_SIZE` | Characters per chunk | `1000` |
| `CHUNK_OVERLAP` | Overlap between chunks | `200` |
| `RETRIEVAL_TOP_K` | Chunks to retrieve | `5` |
| `SIMILARITY_THRESHOLD` | Minimum similarity score | `0.7` |

## Testing

```bash
# Run backend tests
cd backend && npm test

# Run with coverage
cd backend && npm run test:cov

# E2E tests
cd backend && npm run test:e2e
```

## Deployment

### Production Checklist

- [ ] Set strong JWT secret
- [ ] Configure production database
- [ ] Set up SSL certificates
- [ ] Configure environment variables
- [ ] Enable rate limiting
- [ ] Set up monitoring & logging
- [ ] Configure backup strategy

### Scaling

The application supports horizontal scaling:

1. **Backend**: Run multiple instances behind load balancer
2. **Database**: Use PostgreSQL read replicas
3. **Cache**: Redis Cluster for distributed caching
4. **Queue**: Redis-backed Bull queue supports multiple workers

## Security Considerations

- All API endpoints protected with JWT authentication
- File uploads validated (type, size)
- SQL injection prevention via TypeORM
- XSS protection via input sanitization
- Rate limiting on all endpoints
- Row-level security in database queries

## License

MIT License - See [LICENSE](LICENSE) for details.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## Support

For issues and questions, please open a GitHub issue.
