// src/lib/memoryClient.mjs
import { getDb } from './mongoClient.js';
import { QdrantClient } from '@qdrant/js-client-rest';
import OpenAI from 'openai';
import dotenv from 'dotenv';
dotenv.config();

const qdrant = new QdrantClient({ url: process.env.QDRANT_URL || 'http://localhost:6333', checkCompatibility: false });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function storeMemoryMongo({ userId, title, summary, tags = [], intent = null, source }) {
  const db = await getDb();
  const doc = { user_id: userId, title, summary, tags, intent, source, created_at: new Date() };
  await db.collection('memories').insertOne(doc);
  return doc;
}

export async function storeMemoryQdrant({ id, vector, payload, collection = process.env.MEMORY_QDRANT_COLLECTION || 'memories' }) {
  await qdrant.upsert(collection, { wait: true, points: [{ id, vector, payload }] });
  return true;
}

export async function embedText(text) {
  if (!process.env.OPENAI_API_KEY) {
    // deterministic fallback
    const hash = Buffer.from(text).toString('base64').slice(0, 1536);
    return new Array(1536).fill(0).map((_, i) => (hash.charCodeAt(i % hash.length) % 10) / 10);
  }
  const resp = await openai.embeddings.create({ model: 'text-embedding-3-small', input: text });
  return resp.data[0].embedding;
}

