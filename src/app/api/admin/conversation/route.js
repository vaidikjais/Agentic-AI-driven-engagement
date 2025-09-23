// src/app/api/admin/conversation/route.js
import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/mongoClient.js';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');
  const sessionId = searchParams.get('sessionId');
  
  if (!userId || !sessionId) {
    return NextResponse.json({ error: 'userId & sessionId required' }, { status: 400 });
  }
  
  try {
    const db = await getDb();
    const messages = await db.collection('conversations')
      .find({ user_id: userId, session_id: sessionId })
      .sort({ created_at: 1 })
      .toArray();
    
    return NextResponse.json({ messages });
  } catch (error) {
    console.error('Error fetching conversation:', error);
    return NextResponse.json({ error: 'Failed to fetch conversation' }, { status: 500 });
  }
}

