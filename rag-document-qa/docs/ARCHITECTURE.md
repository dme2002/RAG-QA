# Architecture Documentation

## Overview

This document describes the architecture of the RAG Document Q&A application, including system design, data flow, and key design decisions.

## System Architecture

### High-Level Design

```
┌─────────────────────────────────────────────────────────────────┐
│                          Client Layer                            │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │
│  │   Web App   │  │  Mobile App │  │   API Clients│             │
│  │   (React)   │  │   (Future)  │  │              │             │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘             │
└─────────┼────────────────┼────────────────┼─────────────────────┘
          │                │                │
          └────────────────┴────────────────┘
                           │
          ┌────────────────┴────────────────┐
          │         CDN / Load Balancer      │
          │            (Nginx)               │
          └────────────────┬────────────────┘
                           │
┌──────────────────────────┼──────────────────────────────────────┐
│                          │         API Layer (NestJS)           │
│  ┌───────────────────────┼───────────────────────────────────┐  │
│  │                       ▼                                   │  │
│  │  ┌─────────┐  ┌─────────────┐  ┌─────────┐  ┌─────────┐  │  │
│  │  │  Auth   │  │  Documents  │  │  Chat   │  │  Users  │  │  │
│  │  │ Module  │  │   Module    │  │ Module  │  │ Module  │  │  │
│  │  └────┬────┘  └──────┬──────┘  └────┬────┘  └────┬────┘  │  │
│  │       └────────────────┴──────────────┴────────────┘       │  │
│  │                         │                                  │  │
│  │                  ┌──────┴──────┐                          │  │
│  │                  │   Queue     │                          │  │
│  │                  │   (Bull)    │                          │  │
│  │                  └──────┬──────┘                          │  │
│  └─────────────────────────┼──────────────────────────────────┘  │
└────────────────────────────┼─────────────────────────────────────┘
                             │
          ┌──────────────────┼──────────────────┐
          │                  │                  │
          ▼                  ▼                  ▼
┌─────────────────┐ ┌────────────────┐ ┌─────────────────┐
│   PostgreSQL    │ │     Redis      │ │    Pinecone     │
│   (Metadata)    │ │(Cache + Queue) │ │  (Vector DB)    │
└─────────────────┘ └────────────────┘ └─────────────────┘
```

## Components

### 1. Frontend (React + Vite)

**Responsibilities:**
- User interface and experience
- Authentication with Clerk
- File upload with progress tracking
- Real-time chat interface
- Document management UI

**Key Features:**
- Responsive design with Tailwind CSS
- Component library with shadcn/ui
- State management with Zustand
- Optimistic UI updates

### 2. Backend (NestJS)

**Responsibilities:**
- REST API endpoints
- Business logic
- Authentication & authorization
- Document processing orchestration
- RAG pipeline execution

**Modules:**

#### Auth Module
- Clerk webhook handling
- User synchronization
- JWT token management

#### Documents Module
- File upload handling
- Document parsing (PDF, DOCX, TXT)
- Chunking strategy
- Status tracking

#### Chat Module
- Session management
- Message history
- RAG pipeline execution
- Feedback collection

#### Vector Module
- Pinecone integration
- Embedding generation
- Semantic search

### 3. Database Layer

#### PostgreSQL
- User profiles
- Document metadata
- Chat sessions and messages
- Feedback data

#### Redis
- Session cache
- Response cache
- Job queue (Bull)
- Rate limiting

#### Pinecone (Vector DB)
- Document embeddings
- Semantic search index
- Metadata filtering

## Data Flow

### Document Upload Flow

```
User → Frontend → Backend → Queue Worker
                              ↓
                    ┌─────────┴─────────┐
                    ▼                   ▼
              Parse File          Generate Embeddings
                    ↓                   ↓
              Store Text              Pinecone
                    ↓                   ↓
              PostgreSQL          Update Status
```

### Chat Query Flow (RAG Pipeline)

```
User Query → Frontend → Backend
                            ↓
                    Generate Embedding
                            ↓
                    Pinecone Search
                            ↓
                    Retrieve Top-K Chunks
                            ↓
                    Build Context Prompt
                            ↓
                    GPT-4 Generation
                            ↓
                    Return Response + Sources
```

## Design Decisions

### 1. Why NestJS?

- **Modular architecture**: Easy to maintain and test
- **TypeScript-first**: Type safety across the codebase
- **Decorators**: Clean, readable code with metadata
- **Ecosystem**: Rich set of official and community packages
- **Enterprise-ready**: Built-in support for common patterns

### 2. Why Pinecone?

- **Managed service**: No infrastructure to maintain
- **Low latency**: Sub-100ms query times
- **Metadata filtering**: Combine vector + metadata search
- **Scalability**: Handles millions of vectors
- **Hybrid search**: Combine semantic + keyword search

### 3. Why Bull Queue?

- **Redis-backed**: Reliable and fast
- **Job scheduling**: Delayed and recurring jobs
- **Progress tracking**: Real-time job status
- **Retry logic**: Automatic failure handling
- **Rate limiting**: Control processing speed

### 4. Chunking Strategy

**Approach**: Sentence-aware chunking with overlap

```
Chunk Size: 1000 characters
Overlap: 200 characters

Benefits:
- Preserves sentence boundaries
- Maintains context between chunks
- Configurable for different content types
```

### 5. Security Model

**Authentication**: Clerk (OAuth + JWT)
- Social login support
- Webhook-based user sync
- Session management

**Authorization**: User-scoped resources
- Row-level security in database
- User ID filtering on all queries
- No cross-user data access

## Scalability

### Horizontal Scaling

```
                    ┌─────────────┐
                    │   Nginx     │
                    │  (LB)       │
                    └──────┬──────┘
                           │
           ┌───────────────┼───────────────┐
           ▼               ▼               ▼
      ┌─────────┐    ┌─────────┐    ┌─────────┐
      │Backend 1│    │Backend 2│    │Backend 3│
      │ Instance│    │ Instance│    │ Instance│
      └────┬────┘    └────┬────┘    └────┬────┘
           └───────────────┼───────────────┘
                           ▼
                    ┌─────────────┐
                    │   Redis     │
                    │  (Shared)   │
                    └─────────────┘
```

### Database Scaling

**PostgreSQL**:
- Read replicas for query scaling
- Connection pooling with PgBouncer
- Partitioning for large tables

**Redis**:
- Redis Cluster for data sharding
- Sentinel for high availability

**Pinecone**:
- Automatic scaling
- Pod-based pricing
- Collections for multi-tenancy

## Performance Optimizations

### 1. Caching Strategy

```
Level 1: In-memory (NestJS cache)
  - User sessions
  - Configuration

Level 2: Redis
  - API responses
  - Chat responses
  - Document metadata

Level 3: CDN
  - Static assets
  - Uploaded files
```

### 2. Database Optimization

- **Indexes**: B-tree on user_id, created_at
- **Query optimization**: Eager loading with TypeORM
- **Pagination**: Cursor-based for large datasets

### 3. Async Processing

- Document parsing in background
- Embedding generation queued
- Progress tracking via WebSockets (future)

## Monitoring & Observability

### Logging

```typescript
// Structured logging with context
logger.info('Document processed', {
  documentId: doc.id,
  userId: user.id,
  chunks: chunks.length,
  duration: processingTime,
});
```

### Metrics

- Request latency (p50, p95, p99)
- Error rates by endpoint
- Queue depth and processing time
- Database query performance

### Health Checks

```
GET /health
- Database connectivity
- Redis connectivity
- Pinecone connectivity
```

## Future Enhancements

1. **WebSockets**: Real-time updates for document processing
2. **Streaming**: SSE for chat response streaming
3. **Multi-tenancy**: Organization-level isolation
4. **Advanced Search**: Hybrid search with filters
5. **Analytics**: Usage dashboards and insights
6. **Plugins**: Custom document parsers
7. **Mobile App**: React Native client