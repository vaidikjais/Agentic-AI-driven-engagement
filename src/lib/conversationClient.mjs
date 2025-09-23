// src/lib/conversationClient.mjs
import { getDb } from './mongoClient.js';
import crypto from 'crypto';

export function hashText(text) {
  return crypto.createHash('sha256').update(text || '').digest('hex');
}

export async function appendMessage({ userId, sessionId, role, textMasked, textHash }) {
  const db = await getDb();
  const doc = {
    user_id: userId,
    session_id: sessionId,
    role,
    text_masked: textMasked,
    text_hash: textHash,
    created_at: new Date(),
  };
  await db.collection('conversations').insertOne(doc);
  return doc;
}

export async function fetchRecentMessages({ userId, sessionId, limit = 20, withinMinutes = 120 }) {
  const db = await getDb();
  const since = new Date(Date.now() - withinMinutes * 60 * 1000);
  const cursor = db.collection('conversations')
    .find({ user_id: userId, session_id: sessionId, created_at: { $gte: since } })
    .sort({ created_at: 1 })
    .limit(limit);
  return cursor.toArray();
}

