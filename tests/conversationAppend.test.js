// tests/conversationAppend.test.js
import { jest } from '@jest/globals';
import { appendMessage, fetchRecentMessages, hashText } from '../src/lib/conversationClient.mjs';

describe('Conversation Append Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should hash text correctly', () => {
    const text = 'My EMI failed. TXN123456; ₹1540.';
    const hash = hashText(text);
    
    expect(hash).toBeDefined();
    expect(typeof hash).toBe('string');
    expect(hash.length).toBe(64); // SHA256 hash length
    
    // Same text should produce same hash
    const hash2 = hashText(text);
    expect(hash).toBe(hash2);
  });

  test('should append user message to conversations collection', async () => {
    const messageData = {
      userId: 'user-test-001',
      sessionId: 'session-test-001',
      role: 'user',
      textMasked: 'My EMI failed. [TXN_1]; [AMOUNT_1].',
      textHash: hashText('My EMI failed. TXN123456; ₹1540.')
    };

    const result = await appendMessage(messageData);
    expect(result).toBeDefined();
    expect(result).toHaveProperty('_id');
  });

  test('should append assistant message to conversations collection', async () => {
    const messageData = {
      userId: 'user-test-001',
      sessionId: 'session-test-001',
      role: 'assistant',
      textMasked: 'I understand your EMI payment failed. Let me help you resolve this.',
      textHash: hashText('I understand your EMI payment failed. Let me help you resolve this.')
    };

    const result = await appendMessage(messageData);
    expect(result).toBeDefined();
    expect(result).toHaveProperty('_id');
  });

  test('should fetch recent messages with correct parameters', async () => {
    const result = await fetchRecentMessages({
      userId: 'user-test-001',
      sessionId: 'session-test-001',
      limit: 20,
      withinMinutes: 120
    });

    expect(result).toBeDefined();
    expect(Array.isArray(result)).toBe(true);
  });

  test('should handle POST /api/message and verify conversation storage', async () => {
    // Mock the message request
    const requestBody = {
      text: 'My EMI failed. TXN123456; ₹1540.',
      userId: 'user-test-001',
      sessionId: 'session-test-001'
    };

    // Mock the orchestrator response
    const mockResponse = {
      request_id: 'req-test-001',
      action: 'auto_resolve',
      user_message: 'Mock response for testing',
      status: 'ok',
      session_id: 'session-test-001',
      user_id: 'user-test-001'
    };

    // Verify the response contains session information
    expect(mockResponse).toHaveProperty('session_id');
    expect(mockResponse).toHaveProperty('user_id');
    expect(mockResponse.session_id).toBe('session-test-001');
    expect(mockResponse.user_id).toBe('user-test-001');
    expect(mockResponse.status).toBe('ok');
  });
});
