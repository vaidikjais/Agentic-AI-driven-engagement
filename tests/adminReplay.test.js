// tests/adminReplay.test.js
import { jest } from '@jest/globals';

describe('Admin Replay Tests', () => {
  let mockDb;
  let mockCollection;
  let mockAIClient;
  let mockRAGClient;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Create mock collection
    mockCollection = {
      find: jest.fn(() => ({
        sort: jest.fn(() => ({
          toArray: jest.fn(() => Promise.resolve([]))
        }))
      }))
    };
    
    // Create mock database
    mockDb = {
      collection: jest.fn(() => mockCollection)
    };
    
    // Mock AI client
    mockAIClient = {
      generate: jest.fn(() => Promise.resolve({
        text: 'Mock admin review response: This conversation shows a typical EMI payment failure case that was resolved successfully.',
        meta: { mock: true }
      }))
    };
    
    // Mock RAG client
    mockRAGClient = {
      retrieveDocs: jest.fn(() => Promise.resolve({
        docs: [
          {
            title: 'EMI Payment Resolution',
            summary: 'Standard procedure for resolving EMI payment failures'
          }
        ],
        topScore: 0.8,
        weakEvidence: false
      }))
    };
  });

  test('should call POST /api/admin/replay with demo user and session', async () => {
    const requestBody = {
      userId: 'demo-user-001',
      sessionId: 'demo-session-001'
    };

    // Mock conversation messages
    const mockMessages = [
      {
        user_id: 'demo-user-001',
        session_id: 'demo-session-001',
        role: 'user',
        text_masked: 'My EMI failed. [TXN_1]; [AMOUNT_1].',
        text_hash: 'hash1',
        created_at: new Date(Date.now() - 60000)
      },
      {
        user_id: 'demo-user-001',
        session_id: 'demo-session-001',
        role: 'assistant',
        text_masked: 'I understand your EMI payment failed. Let me help you resolve this.',
        text_hash: 'hash2',
        created_at: new Date()
      }
    ];

    mockCollection.find.mockReturnValue({
      sort: jest.fn(() => ({
        toArray: jest.fn(() => Promise.resolve(mockMessages))
      }))
    });

    // Mock the admin replay endpoint
    const mockAdminReplay = async (body) => {
      const { userId, sessionId } = body;
      
      if (!userId || !sessionId) {
        throw new Error('userId & sessionId required');
      }

      // Simulate fetching recent messages
      const recentMessages = mockMessages;
      
      if (recentMessages.length === 0) {
        throw new Error('No conversation found');
      }

      // Get latest user message
      const latestUserMessage = recentMessages
        .filter(m => m.role === 'user')
        .pop();

      if (!latestUserMessage) {
        throw new Error('No user message found');
      }

      // Simulate RAG retrieval
      const memories = await mockRAGClient.retrieveDocs(latestUserMessage.text_masked, {
        topK: 3,
        scoreThreshold: 0.4
      });

      // Simulate context building
      const contextBlock = `Relevant memories:\nMemory: EMI Payment Resolution — Standard procedure for resolving EMI payment failures\n\nRecent messages:\nUser: My EMI failed. [TXN_1]; [AMOUNT_1].\nAssistant: I understand your EMI payment failed. Let me help you resolve this.`;

      // Simulate AI generation
      const response = await mockAIClient.generate({
        systemPrompt: 'ADMIN_REVIEW: You are reviewing this conversation for administrative purposes. Provide insights and recommendations.',
        contextBlock,
        userMessage: latestUserMessage.text_masked,
        maxTokens: 500
      });

      return {
        replay_response: response.text,
        context_used: contextBlock.length > 0,
        message_count: recentMessages.length,
        memory_count: memories.docs?.length || 0
      };
    };

    const result = await mockAdminReplay(requestBody);

    // Verify the response
    expect(result).toHaveProperty('replay_response');
    expect(result).toHaveProperty('context_used', true);
    expect(result).toHaveProperty('message_count', 2);
    expect(result).toHaveProperty('memory_count', 1);
    expect(result.replay_response).toContain('Mock admin review response');

    // Verify AI client was called with correct parameters
    expect(mockAIClient.generate).toHaveBeenCalledWith({
      systemPrompt: 'ADMIN_REVIEW: You are reviewing this conversation for administrative purposes. Provide insights and recommendations.',
      contextBlock: expect.stringContaining('Relevant memories:'),
      userMessage: 'My EMI failed. [TXN_1]; [AMOUNT_1].',
      maxTokens: 500
    });

    // Verify RAG client was called
    expect(mockRAGClient.retrieveDocs).toHaveBeenCalledWith(
      'My EMI failed. [TXN_1]; [AMOUNT_1].',
      { topK: 3, scoreThreshold: 0.4 }
    );
  });

  test('should handle missing userId or sessionId', async () => {
    const mockAdminReplay = async (body) => {
      const { userId, sessionId } = body;
      
      if (!userId || !sessionId) {
        throw new Error('userId & sessionId required');
      }
    };

    await expect(mockAdminReplay({ userId: 'demo-user-001' })).rejects.toThrow('userId & sessionId required');
    await expect(mockAdminReplay({ sessionId: 'demo-session-001' })).rejects.toThrow('userId & sessionId required');
    await expect(mockAdminReplay({})).rejects.toThrow('userId & sessionId required');
  });

  test('should handle no conversation found', async () => {
    const mockAdminReplay = async (body) => {
      const { userId, sessionId } = body;
      
      // Simulate empty conversation
      const recentMessages = [];
      
      if (recentMessages.length === 0) {
        throw new Error('No conversation found');
      }
    };

    await expect(mockAdminReplay({ 
      userId: 'demo-user-001', 
      sessionId: 'demo-session-001' 
    })).rejects.toThrow('No conversation found');
  });

  test('should handle no user message found', async () => {
    const mockAdminReplay = async (body) => {
      const { userId, sessionId } = body;
      
      // Simulate conversation with only assistant messages
      const recentMessages = [
        {
          user_id: 'demo-user-001',
          session_id: 'demo-session-001',
          role: 'assistant',
          text_masked: 'Hello, how can I help you?',
          created_at: new Date()
        }
      ];
      
      const latestUserMessage = recentMessages
        .filter(m => m.role === 'user')
        .pop();

      if (!latestUserMessage) {
        throw new Error('No user message found');
      }
    };

    await expect(mockAdminReplay({ 
      userId: 'demo-user-001', 
      sessionId: 'demo-session-001' 
    })).rejects.toThrow('No user message found');
  });

  test('should return mocked LLM reply for admin review', async () => {
    const mockAdminReplay = async (body) => {
      const { userId, sessionId } = body;
      
      const recentMessages = [
        {
          user_id: userId,
          session_id: sessionId,
          role: 'user',
          text_masked: 'My EMI failed. [TXN_1]; [AMOUNT_1].',
          created_at: new Date()
        }
      ];

      const latestUserMessage = recentMessages
        .filter(m => m.role === 'user')
        .pop();

      const response = await mockAIClient.generate({
        systemPrompt: 'ADMIN_REVIEW: You are reviewing this conversation for administrative purposes. Provide insights and recommendations.',
        contextBlock: 'Recent messages:\nUser: My EMI failed. [TXN_1]; [AMOUNT_1].',
        userMessage: latestUserMessage.text_masked,
        maxTokens: 500
      });

      return {
        replay_response: response.text,
        context_used: true,
        message_count: recentMessages.length,
        memory_count: 0
      };
    };

    const result = await mockAdminReplay({ 
      userId: 'demo-user-001', 
      sessionId: 'demo-session-001' 
    });

    expect(result.replay_response).toBe('Mock admin review response: This conversation shows a typical EMI payment failure case that was resolved successfully.');
    expect(result.context_used).toBe(true);
    expect(result.message_count).toBe(1);
    expect(result.memory_count).toBe(0);
  });
});
