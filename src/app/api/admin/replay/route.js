// src/app/api/admin/replay/route.js
import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/mongoClient.js';
import { fetchRecentMessages } from '../../../../lib/conversationClient.mjs';
import { buildContextBlock } from '../../../../lib/contextBuilder.mjs';
import { summarizer } from '../../../../lib/summarizer.mjs';
import AIClient from '../../../../lib/aiClient.js';
import RAGClient from '../../../../lib/ragClient.mjs';

export async function POST(req) {
  try {
    const { userId, sessionId } = await req.json();
    
    if (!userId || !sessionId) {
      return NextResponse.json({ error: 'userId & sessionId required' }, { status: 400 });
    }
    
    // Fetch recent messages
    const recentMessages = await fetchRecentMessages({ 
      userId, 
      sessionId, 
      limit: 20, 
      withinMinutes: 120 
    });
    
    if (recentMessages.length === 0) {
      return NextResponse.json({ error: 'No conversation found' }, { status: 404 });
    }
    
    // Get the latest user message for context
    const latestUserMessage = recentMessages
      .filter(m => m.role === 'user')
      .pop();
    
    if (!latestUserMessage) {
      return NextResponse.json({ error: 'No user message found' }, { status: 404 });
    }
    
    // Fetch relevant memories with RAG
    const ragClient = new RAGClient();
    const memories = await ragClient.retrieveDocs(latestUserMessage.text_masked, {
      topK: 3,
      scoreThreshold: 0.4
    }).catch(() => ({ docs: [] }));
    
    // Build context block
    const contextBlock = await buildContextBlock({ 
      recentMsgs: recentMessages, 
      memories: memories.docs || [], 
      summarizerInstance: summarizer 
    });
    
    // Generate admin review response
    const aiClient = new AIClient();
    const response = await aiClient.generate({
      systemPrompt: 'ADMIN_REVIEW: You are reviewing this conversation for administrative purposes. Provide insights and recommendations.',
      contextBlock,
      userMessage: latestUserMessage.text_masked,
      maxTokens: 500
    });
    
    return NextResponse.json({ 
      replay_response: response.text,
      context_used: contextBlock.length > 0,
      message_count: recentMessages.length,
      memory_count: memories.docs?.length || 0
    });
    
  } catch (error) {
    console.error('Error in admin replay:', error);
    return NextResponse.json({ error: 'Failed to replay conversation' }, { status: 500 });
  }
}

