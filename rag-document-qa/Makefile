# RAG Document Q&A - Makefile

.PHONY: help install dev build test docker-up docker-down clean

# Default target
help:
	@echo "RAG Document Q&A - Available Commands:"
	@echo ""
	@echo "  make install       - Install dependencies for all services"
	@echo "  make dev           - Start development environment"
	@echo "  make dev-db        - Start development databases only"
	@echo "  make build         - Build all services"
	@echo "  make test          - Run tests"
	@echo "  make docker-up     - Start production Docker environment"
	@echo "  make docker-down   - Stop Docker environment"
	@echo "  make clean         - Clean build artifacts and dependencies"
	@echo ""

# Install dependencies
install:
	@echo "Installing backend dependencies..."
	cd backend && npm install
	@echo "Installing frontend dependencies..."
	cd frontend-new && npm install

# Development - Start databases only
dev-db:
	@echo "Starting development databases..."
	docker-compose -f infra/docker-compose.dev.yml up -d

# Development - Start all services
dev: dev-db
	@echo "Starting development servers..."
	@echo "Backend will start on http://localhost:3001"
	@echo "Frontend will start on http://localhost:3000"
	cd backend && npm run start:dev &
	cd frontend-new && npm run dev

# Build all services
build:
	@echo "Building backend..."
	cd backend && npm run build
	@echo "Building frontend..."
	cd frontend-new && npm run build

# Run tests
test:
	@echo "Running backend tests..."
	cd backend && npm test

# Docker - Production
docker-up:
	@echo "Starting production environment..."
	docker-compose -f infra/docker-compose.yml up -d --build

docker-down:
	@echo "Stopping Docker environment..."
	docker-compose -f infra/docker-compose.yml down

docker-logs:
	@echo "Showing logs..."
	docker-compose -f infra/docker-compose.yml logs -f

# Clean
clean:
	@echo "Cleaning build artifacts..."
	cd backend && rm -rf dist node_modules
	cd frontend-new && rm -rf dist node_modules
	docker-compose -f infra/docker-compose.yml down -v
	docker-compose -f infra/docker-compose.dev.yml down -v

# Database migrations
migration-generate:
	cd backend && npm run migration:generate

migration-run:
	cd backend && npm run migration:run

migration-revert:
	cd backend && npm run migration:revert