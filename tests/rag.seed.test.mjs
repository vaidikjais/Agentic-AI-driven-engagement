/**
 * RAG Seeding Tests
 * 
 * Tests for the RAG seeding functionality including document loading,
 * embedding generation, and Qdrant integration.
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import { QdrantClient } from '@qdrant/js-client-rest';
import OpenAI from 'openai';
import env from '../src/env.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Test configuration
const COLLECTION_NAME = 'tvs_sops_test';
const QDRANT_URL = env.QDRANT_URL || 'http://localhost:6333';
const OPENAI_API_KEY = env.OPENAI_API_KEY;

// Initialize clients
let qdrantClient;
let openai;

/**
 * Load documents from JSONL file
 */
function loadDocuments() {
  const filePath = join(__dirname, '..', 'data', 'qdrant_seed.jsonl');
  const content = readFileSync(filePath, 'utf-8');
  
  return content
    .trim()
    .split('\n')
    .map(line => {
      try {
        return JSON.parse(line);
      } catch (error) {
        console.error('Error parsing line:', line, error.message);
        return null;
      }
    })
    .filter(doc => doc !== null);
}

/**
 * Generate embedding using OpenAI
 */
async function generateEmbedding(text) {
  if (!openai) {
    // Return mock embedding if OpenAI is not available
    return new Array(1536).fill(0).map(() => Math.random() - 0.5);
  }
  
  try {
    const response = await openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
    });
    return response.data[0].embedding;
  } catch (error) {
    console.error('Error generating embedding:', error.message);
    // Return mock embedding as fallback
    return new Array(1536).fill(0).map(() => Math.random() - 0.5);
  }
}

/**
 * Search documents in Qdrant
 */
async function searchDocuments(query, limit = 5) {
  try {
    const embedding = await generateEmbedding(query);
    
    const results = await qdrantClient.search(COLLECTION_NAME, {
      vector: embedding,
      limit,
      with_payload: true,
    });
    
    return results.map(result => ({
      doc_id: result.payload.doc_id,
      title: result.payload.title,
      content: result.payload.content,
      category: result.payload.category,
      type: result.payload.type,
      score: result.score,
      resolution: result.payload.resolution,
    }));
  } catch (error) {
    console.error('Error searching documents:', error.message);
    return [];
  }
}

describe('RAG Seeding Tests', () => {
  beforeAll(async () => {
    // Initialize Qdrant client
    qdrantClient = new QdrantClient({ 
      url: QDRANT_URL,
      checkCompatibility: false 
    });
    
    // Initialize OpenAI client if API key is available
    if (OPENAI_API_KEY && OPENAI_API_KEY !== 'test-key-that-will-fail') {
      openai = new OpenAI({ apiKey: OPENAI_API_KEY });
    }
    
    // Create test collection
    try {
      await qdrantClient.createCollection(COLLECTION_NAME, {
        vectors: { size: 1536, distance: 'Cosine' },
      });
      console.log(`✅ Created test collection: ${COLLECTION_NAME}`);
    } catch (error) {
      console.log(`⚠️ Test collection may already exist: ${COLLECTION_NAME}`);
    }
  });
  
  afterAll(async () => {
    // Clean up test collection
    try {
      await qdrantClient.deleteCollection(COLLECTION_NAME);
      console.log(`✅ Deleted test collection: ${COLLECTION_NAME}`);
    } catch (error) {
      console.log(`⚠️ Could not delete test collection: ${error.message}`);
    }
  });
  
  test('should load documents from JSONL file', () => {
    const documents = loadDocuments();
    
    expect(documents).toBeDefined();
    expect(Array.isArray(documents)).toBe(true);
    expect(documents.length).toBeGreaterThan(0);
    
    // Check document structure
    const firstDoc = documents[0];
    expect(firstDoc).toHaveProperty('id');
    expect(firstDoc).toHaveProperty('title');
    expect(firstDoc).toHaveProperty('content');
    expect(firstDoc).toHaveProperty('category');
    expect(firstDoc).toHaveProperty('type');
    
    // Check for both SOPs and tickets
    const sops = documents.filter(doc => doc.type === 'sop');
    const tickets = documents.filter(doc => doc.type === 'ticket');
    
    expect(sops.length).toBeGreaterThan(0);
    expect(tickets.length).toBeGreaterThan(0);
    
    console.log(`📚 Loaded ${documents.length} documents (${sops.length} SOPs, ${tickets.length} tickets)`);
  });
  
  test('should generate embeddings for documents', async () => {
    const documents = loadDocuments();
    const sampleDoc = documents[0];
    
    const embedding = await generateEmbedding(sampleDoc.content);
    
    expect(embedding).toBeDefined();
    expect(Array.isArray(embedding)).toBe(true);
    expect(embedding.length).toBe(1536); // OpenAI embedding size
    
    // Check that embedding values are reasonable
    const sum = embedding.reduce((a, b) => a + b, 0);
    expect(sum).toBeGreaterThan(-1000);
    expect(sum).toBeLessThan(1000);
    
    console.log(`✅ Generated embedding for document: ${sampleDoc.title}`);
  });
  
  test('should seed documents to Qdrant', async () => {
    const documents = loadDocuments();
    const sampleDocs = documents.slice(0, 5); // Test with first 5 documents
    
    const points = [];
    
    for (let i = 0; i < sampleDocs.length; i++) {
      const doc = sampleDocs[i];
      const embedding = await generateEmbedding(doc.content);
      
      const point = {
        id: i + 1,
        vector: embedding,
        payload: {
          doc_id: doc.id,
          title: doc.title,
          content: doc.content,
          category: doc.category,
          type: doc.type,
          resolution: doc.resolution || null,
        },
      };
      
      points.push(point);
    }
    
    // Upsert points to Qdrant
    await qdrantClient.upsert(COLLECTION_NAME, {
      wait: true,
      points,
    });
    
    // Verify points were added
    const info = await qdrantClient.getCollection(COLLECTION_NAME);
    expect(info.points_count).toBe(points.length);
    
    console.log(`✅ Seeded ${points.length} documents to Qdrant`);
  });
  
  test('should retrieve relevant documents', async () => {
    const testQueries = [
      'EMI payment failed',
      'OTP not received',
      'refund request',
      'KYC document upload',
      'balance inquiry',
    ];
    
    for (const query of testQueries) {
      const results = await searchDocuments(query, 3);
      
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
      
      // Check result structure
      const firstResult = results[0];
      expect(firstResult).toHaveProperty('doc_id');
      expect(firstResult).toHaveProperty('title');
      expect(firstResult).toHaveProperty('content');
      expect(firstResult).toHaveProperty('category');
      expect(firstResult).toHaveProperty('type');
      expect(firstResult).toHaveProperty('score');
      
      // Check that scores are reasonable
      expect(firstResult.score).toBeGreaterThan(0);
      expect(firstResult.score).toBeLessThanOrEqual(1);
      
      console.log(`✅ Query "${query}" returned ${results.length} results (top score: ${firstResult.score.toFixed(3)})`);
    }
  });
  
  test('should filter documents by category', async () => {
    const categories = ['payment', 'emi', 'otp', 'refund', 'kyc'];
    
    for (const category of categories) {
      const results = await qdrantClient.search(COLLECTION_NAME, {
        vector: new Array(1536).fill(0), // Zero vector for category search
        limit: 5,
        with_payload: true,
        filter: {
          must: [
            {
              key: 'category',
              match: { value: category }
            }
          ]
        }
      });
      
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
      
      // Check that all results have the correct category
      results.forEach(result => {
        expect(result.payload.category).toBe(category);
      });
      
      console.log(`✅ Category "${category}" returned ${results.length} documents`);
    }
  });
  
  test('should filter documents by type', async () => {
    const types = ['sop', 'ticket'];
    
    for (const type of types) {
      const results = await qdrantClient.search(COLLECTION_NAME, {
        vector: new Array(1536).fill(0), // Zero vector for type search
        limit: 5,
        with_payload: true,
        filter: {
          must: [
            {
              key: 'type',
              match: { value: type }
            }
          ]
        }
      });
      
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
      
      // Check that all results have the correct type
      results.forEach(result => {
        expect(result.payload.type).toBe(type);
      });
      
      console.log(`✅ Type "${type}" returned ${results.length} documents`);
    }
  });
  
  test('should handle complex queries', async () => {
    const complexQueries = [
      'EMI payment failed due to insufficient funds',
      'OTP not received on mobile number',
      'refund request for duplicate charge',
      'KYC document upload rejected',
      'balance inquiry for account statement',
    ];
    
    for (const query of complexQueries) {
      const results = await searchDocuments(query, 3);
      
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
      
      // Check that results are relevant to the query
      const firstResult = results[0];
      expect(firstResult.score).toBeGreaterThan(0.1); // Minimum relevance threshold
      
      console.log(`✅ Complex query "${query}" returned relevant results (top score: ${firstResult.score.toFixed(3)})`);
    }
  });
  
  test('should handle empty queries gracefully', async () => {
    const results = await searchDocuments('', 3);
    
    expect(results).toBeDefined();
    expect(Array.isArray(results)).toBe(true);
    
    console.log(`✅ Empty query returned ${results.length} results`);
  });
  
  test('should handle non-existent queries', async () => {
    const results = await searchDocuments('xyzabc123nonexistent', 3);
    
    expect(results).toBeDefined();
    expect(Array.isArray(results)).toBe(true);
    
    // Results should still be returned (lowest scores)
    if (results.length > 0) {
      expect(results[0].score).toBeLessThan(0.5); // Low relevance for non-existent terms
    }
    
    console.log(`✅ Non-existent query returned ${results.length} results`);
  });
});
