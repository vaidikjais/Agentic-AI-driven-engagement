# TVS Credit Memory System - Runbook

## Quick Start Commands

### 1. Seed Demo Users and Qdrant Documents

```bash
# Seed demo users
npm run seed:users

# Seed Qdrant with demo documents
node scripts/seed-qdrant-demo.mjs
```

### 2. Start Development Server

```bash
npm run dev
```

### 3. Run Tests

```bash
# Run all memory system tests
npm test -- tests/conversationAppend.test.js --detectOpenHandles
npm test -- tests/contextInclusion.test.js --detectOpenHandles
npm test -- tests/adminReplay.test.js --detectOpenHandles

# Or run the whole test suite
npm test -- --detectOpenHandles
```

### 4. Manual Verification

#### Test Conversation Memory

1. Open app: `http://localhost:3000`
2. Go to `/demo` and choose a demo user
3. Navigate to `/chat`
4. Send message: `My EMI failed. TXN123456; ₹1540.`
5. Check server logs for:
   - ✅ User message appended to conversations
   - ✅ LLM call with CONTEXT_START block
   - ✅ Assistant reply appended to conversations

#### Test Admin Endpoints

1. **Get Conversation Timeline:**

   ```bash
   curl "http://localhost:3000/api/admin/conversation?userId=demo-user-001&sessionId=session-001"
   ```

2. **Admin Replay:**
   ```bash
   curl -X POST "http://localhost:3000/api/admin/replay" \
     -H "Content-Type: application/json" \
     -d '{"userId": "demo-user-001", "sessionId": "session-001"}'
   ```

## Environment Configuration

Create `.env.local` with:

```env
# Memory System Configuration
MEMORY_ENABLED=true
MEMORY_QDRANT_COLLECTION=memories
MEMORY_SUMMARIZER_MAX_TOKENS=500
QDRANT_URL=http://localhost:6333

# Optional: OpenAI API Key (uses deterministic fallback if not provided)
OPENAI_API_KEY=your-openai-key-here
```

## Key Features Implemented

### ✅ Conversation Storage

- Every user message is stored in MongoDB `conversations` collection (PII masked)
- SHA256 hashing for deduplication
- Session-based conversation tracking

### ✅ Context Building

- Recent messages (last 20, within 2 hours)
- Relevant memories from RAG retrieval
- Older conversation summarization
- Context block passed to LLM with CONTEXT_START/CONTEXT_END markers

### ✅ Memory Persistence

- MongoDB storage for memory metadata
- Qdrant vector storage for semantic search
- Deterministic embedding fallback when OpenAI unavailable

### ✅ Admin Endpoints

- `GET /api/admin/conversation` - Retrieve conversation timeline
- `POST /api/admin/replay` - Rebuild context and get LLM suggestions

### ✅ PII Safety

- All PII masked before storage and LLM calls
- No raw PII leaves the server
- Verified in tests

## Test Scenarios

### Scenario 1: EMI Payment Issue

```
User: "My EMI failed. TXN123456; ₹1540."
Expected: Context includes recent messages, relevant EMI memories, proper PII masking
```

### Scenario 2: Multi-turn Conversation

```
User: "Hello, I need help with my EMI."
Assistant: "I'm here to help. What seems to be the issue?"
User: "My EMI failed. TXN123456; ₹1540."
Expected: Context includes previous conversation, summarization of older messages
```

### Scenario 3: Admin Review

```
Admin calls: POST /api/admin/replay
Expected: Returns LLM analysis of conversation with context and recommendations
```

## Troubleshooting

### Tests Failing

- Ensure MongoDB and Qdrant are running
- Check `.env.local` configuration
- Run with `--detectOpenHandles` flag

### Memory Not Working

- Verify `MEMORY_ENABLED=true` in environment
- Check MongoDB connection
- Ensure Qdrant is accessible

### PII Leakage

- All text is masked before LLM calls
- Check server logs for PII detection warnings
- Verify masking in conversation storage

## Architecture

```
User Message → PII Masking → Conversation Storage → Context Building → LLM Generation → Assistant Storage
                     ↓
              Memory Creation (when rules trigger)
                     ↓
              MongoDB + Qdrant Storage
```

## Files Modified/Created

### New Files

- `src/lib/conversationClient.mjs` - Conversation storage
- `src/lib/contextBuilder.mjs` - Context assembly
- `src/lib/summarizer.mjs` - Conversation summarization
- `src/lib/memoryClient.mjs` - Memory persistence
- `src/app/api/admin/conversation/route.js` - Admin conversation endpoint
- `src/app/api/admin/replay/route.js` - Admin replay endpoint
- `tests/conversationAppend.test.js` - Conversation tests
- `tests/contextInclusion.test.js` - Context tests
- `tests/adminReplay.test.js` - Admin endpoint tests

### Modified Files

- `src/lib/orchestrator.mjs` - Wired conversation storage and context
- `src/lib/aiClient.js` - Added contextBlock support
- `env.example` - Added memory system configuration
- `tests/setup.js` - Added conversation client mocking
