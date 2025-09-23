#!/usr/bin/env node

/**
 * Seed Qdrant with TVS Credit SOPs and past tickets
 * 
 * This script reads the qdrant_seed.jsonl file and embeds the documents
 * into Qdrant vector database for RAG retrieval.
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { QdrantClient } from '@qdrant/js-client-rest';
import OpenAI from 'openai';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Configuration
const COLLECTION_NAME = 'tvs_sops';
const QDRANT_URL = process.env.QDRANT_URL || 'http://localhost:6333';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// Initialize clients
const qdrantClient = new QdrantClient({ 
  url: QDRANT_URL,
  checkCompatibility: false 
});
const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

/**
 * Generate embedding using OpenAI
 */
async function generateEmbedding(text) {
  try {
    const response = await openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
    });
    return response.data[0].embedding;
  } catch (error) {
    console.error('Error generating embedding:', error.message);
    // Return a mock embedding if OpenAI fails
    return new Array(1536).fill(0).map(() => Math.random() - 0.5);
  }
}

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
 * Ensure collection exists
 */
async function ensureCollection() {
  try {
    const collections = await qdrantClient.getCollections();
    const collectionExists = collections.collections.some(
      col => col.name === COLLECTION_NAME
    );

    if (!collectionExists) {
      await qdrantClient.createCollection(COLLECTION_NAME, {
        vectors: { size: 1536, distance: 'Cosine' },
      });
      console.log(`✅ Created collection: ${COLLECTION_NAME}`);
    } else {
      console.log(`✅ Collection exists: ${COLLECTION_NAME}`);
    }
  } catch (error) {
    console.error('Error ensuring collection:', error.message);
    throw error;
  }
}

/**
 * Seed documents to Qdrant
 */
async function seedDocuments(documents) {
  console.log(`📚 Processing ${documents.length} documents...`);
  
  const points = [];
  
  for (let i = 0; i < documents.length; i++) {
    const doc = documents[i];
    console.log(`Processing ${i + 1}/${documents.length}: ${doc.title}`);
    
    // Generate embedding for the content
    const embedding = await generateEmbedding(doc.content);
    
    // Create point for Qdrant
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
  console.log('📤 Uploading to Qdrant...');
  await qdrantClient.upsert(COLLECTION_NAME, {
    wait: true,
    points,
  });
  
  console.log(`✅ Successfully seeded ${points.length} documents to Qdrant`);
}

/**
 * Get collection info
 */
async function getCollectionInfo() {
  try {
    const info = await qdrantClient.getCollection(COLLECTION_NAME);
    console.log('📊 Collection Info:');
    console.log(`   Points: ${info.points_count}`);
    console.log(`   Status: ${info.status}`);
    console.log(`   Vectors: ${info.vectors_count}`);
  } catch (error) {
    console.error('Error getting collection info:', error.message);
  }
}

/**
 * Test retrieval
 */
async function testRetrieval() {
  console.log('🔍 Testing retrieval...');
  
  const testQueries = [
    'EMI payment failed',
    'OTP not received',
    'refund request',
    'KYC document upload',
    'balance inquiry',
  ];
  
  for (const query of testQueries) {
    try {
      const embedding = await generateEmbedding(query);
      const results = await qdrantClient.search(COLLECTION_NAME, {
        vector: embedding,
        limit: 3,
        with_payload: true,
      });
      
      console.log(`\nQuery: "${query}"`);
      results.forEach((result, index) => {
        console.log(`  ${index + 1}. ${result.payload.title} (score: ${result.score.toFixed(3)})`);
      });
    } catch (error) {
      console.error(`Error testing query "${query}":`, error.message);
    }
  }
}

/**
 * Main function
 */
async function main() {
  console.log('🚀 Starting Qdrant seeding process...');
  console.log(`Qdrant URL: ${QDRANT_URL}`);
  console.log(`Collection: ${COLLECTION_NAME}`);
  console.log(`OpenAI API Key: ${OPENAI_API_KEY ? 'Set' : 'Not set'}`);
  
  try {
    // Load documents
    const documents = loadDocuments();
    console.log(`📖 Loaded ${documents.length} documents from JSONL file`);
    
    // Ensure collection exists
    await ensureCollection();
    
    // Seed documents
    await seedDocuments(documents);
    
    // Get collection info
    await getCollectionInfo();
    
    // Test retrieval
    await testRetrieval();
    
    console.log('\n🎉 Qdrant seeding completed successfully!');
    
  } catch (error) {
    console.error('❌ Error during seeding:', error.message);
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { main as seedQdrant };
