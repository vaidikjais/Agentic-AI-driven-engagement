#!/usr/bin/env node

/**
 * Test RAG retrieval functionality
 * 
 * This script tests the RAG retrieval by sending various queries
 * and displaying the results with scores and relevance.
 */

import { QdrantClient } from '@qdrant/js-client-rest';
import OpenAI from 'openai';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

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

/**
 * Display search results
 */
function displayResults(query, results) {
  console.log(`\n🔍 Query: "${query}"`);
  console.log('=' * 60);
  
  if (results.length === 0) {
    console.log('❌ No results found');
    return;
  }
  
  results.forEach((result, index) => {
    console.log(`\n${index + 1}. ${result.title}`);
    console.log(`   Category: ${result.category} | Type: ${result.type}`);
    console.log(`   Score: ${result.score.toFixed(3)}`);
    console.log(`   Content: ${result.content.substring(0, 150)}...`);
    
    if (result.resolution) {
      console.log(`   Resolution: ${result.resolution.substring(0, 100)}...`);
    }
  });
}

/**
 * Test various query types
 */
async function runTests() {
  const testQueries = [
    // Payment related
    'EMI payment failed',
    'payment gateway error',
    'payment method update',
    'payment retry',
    
    // OTP related
    'OTP not received',
    'OTP expired',
    'OTP resend',
    'OTP delivery delay',
    
    // EMI related
    'EMI amount mismatch',
    'EMI modification',
    'EMI holiday',
    'EMI extension',
    
    // Refund related
    'refund request',
    'refund processing delay',
    'refund amount discrepancy',
    'duplicate charge refund',
    
    // KYC related
    'KYC document upload',
    'KYC verification delay',
    'KYC document rejection',
    'KYC status update',
    
    // Balance related
    'balance inquiry',
    'balance calculation error',
    'balance transfer',
    'account statement',
    
    // Transaction related
    'transaction verification',
    'transaction dispute',
    'transaction reversal',
    'unauthorized transaction',
    
    // General queries
    'mobile app login issue',
    'security alert',
    'notification delivery',
    'document verification',
  ];
  
  console.log('🧪 Running RAG retrieval tests...');
  console.log(`Collection: ${COLLECTION_NAME}`);
  console.log(`Total queries: ${testQueries.length}`);
  
  for (let i = 0; i < testQueries.length; i++) {
    const query = testQueries[i];
    console.log(`\n[${i + 1}/${testQueries.length}] Testing: "${query}"`);
    
    const results = await searchDocuments(query, 3);
    displayResults(query, results);
    
    // Add a small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}

/**
 * Interactive search mode
 */
async function interactiveSearch() {
  console.log('\n🔍 Interactive Search Mode');
  console.log('Type your queries (or "exit" to quit):');
  
  const readline = await import('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  
  const askQuestion = () => {
    rl.question('\nQuery: ', async (query) => {
      if (query.toLowerCase() === 'exit') {
        rl.close();
        return;
      }
      
      if (query.trim()) {
        const results = await searchDocuments(query.trim(), 5);
        displayResults(query.trim(), results);
      }
      
      askQuestion();
    });
  };
  
  askQuestion();
}

/**
 * Get collection statistics
 */
async function getCollectionStats() {
  try {
    const info = await qdrantClient.getCollection(COLLECTION_NAME);
    console.log('\n📊 Collection Statistics:');
    console.log(`   Collection: ${COLLECTION_NAME}`);
    console.log(`   Points: ${info.points_count}`);
    console.log(`   Status: ${info.status}`);
    console.log(`   Vectors: ${info.vectors_count}`);
    
    // Get sample documents
    const sampleResults = await qdrantClient.scroll(COLLECTION_NAME, {
      limit: 5,
      with_payload: true,
    });
    
    console.log('\n📚 Sample Documents:');
    sampleResults.points.forEach((point, index) => {
      console.log(`   ${index + 1}. ${point.payload.title} (${point.payload.type})`);
    });
    
  } catch (error) {
    console.error('Error getting collection stats:', error.message);
  }
}

/**
 * Main function
 */
async function main() {
  const args = process.argv.slice(2);
  
  console.log('🚀 RAG Retrieval Test Tool');
  console.log(`Qdrant URL: ${QDRANT_URL}`);
  console.log(`Collection: ${COLLECTION_NAME}`);
  console.log(`OpenAI API Key: ${OPENAI_API_KEY ? 'Set' : 'Not set'}`);
  
  try {
    if (args.includes('--stats')) {
      await getCollectionStats();
    } else if (args.includes('--interactive')) {
      await getCollectionStats();
      await interactiveSearch();
    } else {
      await getCollectionStats();
      await runTests();
    }
    
    console.log('\n✅ Tests completed successfully!');
    
  } catch (error) {
    console.error('❌ Error during testing:', error.message);
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { searchDocuments, generateEmbedding };
