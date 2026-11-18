-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Add embedding vector and embeddingModel text column to chunks table
ALTER TABLE "chunks" ADD COLUMN IF NOT EXISTS "embedding" vector;
ALTER TABLE "chunks" ADD COLUMN IF NOT EXISTS "embeddingModel" TEXT;
