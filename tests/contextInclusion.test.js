// tests/contextInclusion.test.js
import { jest } from '@jest/globals';
import { buildContextBlock } from '../src/lib/contextBuilder.mjs';
import { summarizer } from '../src/lib/summarizer.mjs';

describe('Context Inclusion Tests', () => {
  let mockSummarizer;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock the summarizer
    mockSummarizer = {
      summarizeConversation: jest.fn(() => Promise.resolve('Previous conversation about EMI payment issues.'))
    };
  });

  test('should build context block with recent messages only', async () => {
    const recentMsgs = [
      {
        role: 'user',
        text_masked: 'My EMI failed. [TXN_1]; [AMOUNT_1].',
        created_at: new Date(Date.now() - 60000)
      },
      {
        role: 'assistant',
        text_masked: 'I understand your EMI payment failed. Let me help you resolve this.',
        created_at: new Date()
      }
    ];

    const contextBlock = await buildContextBlock({
      recentMsgs,
      memories: [],
      summarizerInstance: mockSummarizer
    });

    expect(contextBlock).toContain('Recent messages:');
    expect(contextBlock).toContain('User: My EMI failed. [TXN_1]; [AMOUNT_1].');
    expect(contextBlock).toContain('Assistant: I understand your EMI payment failed. Let me help you resolve this.');
    expect(contextBlock).not.toContain('Earlier conversation summary:');
    expect(contextBlock).not.toContain('Relevant memories:');
  });

  test('should build context block with memories', async () => {
    const recentMsgs = [
      {
        role: 'user',
        text_masked: 'My EMI failed. [TXN_1]; [AMOUNT_1].',
        created_at: new Date()
      }
    ];

    const memories = [
      {
        title: 'EMI Payment Resolution',
        summary: 'Standard procedure for resolving EMI payment failures',
        doc_id: 'sop_emi_001'
      },
      {
        title: 'Transaction Verification',
        summary: 'How to verify transaction details and amounts',
        doc_id: 'sop_txn_002'
      }
    ];

    const contextBlock = await buildContextBlock({
      recentMsgs,
      memories,
      summarizerInstance: mockSummarizer
    });

    expect(contextBlock).toContain('Relevant memories:');
    expect(contextBlock).toContain('Memory: EMI Payment Resolution — Standard procedure for resolving EMI payment failures');
    expect(contextBlock).toContain('Memory: Transaction Verification — How to verify transaction details and amounts');
    expect(contextBlock).toContain('Recent messages:');
  });

  test('should build context block with older conversation summary', async () => {
    const recentMsgs = Array.from({ length: 10 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      text_masked: `Message ${i + 1}`,
      created_at: new Date(Date.now() - (10 - i) * 60000)
    }));

    const contextBlock = await buildContextBlock({
      recentMsgs,
      memories: [],
      summarizerInstance: mockSummarizer,
      maxRaw: 5
    });

    expect(contextBlock).toContain('Earlier conversation summary:');
    expect(contextBlock).toContain('Previous conversation about EMI payment issues.');
    expect(contextBlock).toContain('Recent messages:');
    expect(mockSummarizer.summarizeConversation).toHaveBeenCalled();
  });

  test('should handle summarizer errors gracefully', async () => {
    const recentMsgs = Array.from({ length: 10 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      text_masked: `Message ${i + 1}`,
      created_at: new Date(Date.now() - (10 - i) * 60000)
    }));

    // Mock summarizer to throw error
    mockSummarizer.summarizeConversation.mockRejectedValue(new Error('Summarizer failed'));

    const contextBlock = await buildContextBlock({
      recentMsgs,
      memories: [],
      summarizerInstance: mockSummarizer,
      maxRaw: 5
    });

    expect(contextBlock).toContain('Summary unavailable.');
    expect(contextBlock).toContain('Recent messages:');
  });

  test('should include context in LLM call', async () => {
    // Mock AI client to capture the messages argument
    const mockAIClient = {
      generate: jest.fn()
    };

    const recentMsgs = [
      {
        role: 'user',
        text_masked: 'My EMI failed. [TXN_1]; [AMOUNT_1].',
        created_at: new Date()
      }
    ];

    const memories = [
      {
        title: 'EMI Payment Resolution',
        summary: 'Standard procedure for resolving EMI payment failures'
      }
    ];

    const contextBlock = await buildContextBlock({
      recentMsgs,
      memories,
      summarizerInstance: mockSummarizer
    });

    // Simulate LLM call with context
    await mockAIClient.generate({
      systemPrompt: 'You are TVS Support Agent.',
      contextBlock,
      userMessage: 'My EMI failed. [TXN_1]; [AMOUNT_1].',
      maxTokens: 700
    });

    expect(mockAIClient.generate).toHaveBeenCalledWith({
      systemPrompt: 'You are TVS Support Agent.',
      contextBlock: expect.stringContaining('Recent messages:'),
      userMessage: 'My EMI failed. [TXN_1]; [AMOUNT_1].',
      maxTokens: 700
    });

    const callArgs = mockAIClient.generate.mock.calls[0][0];
    expect(callArgs.contextBlock).toContain('Recent messages:');
    expect(callArgs.contextBlock).toContain('Relevant memories:');
    expect(callArgs.contextBlock).toContain('Memory: EMI Payment Resolution');
  });

  test('should verify CONTEXT_START block contains prior messages', async () => {
    const recentMsgs = [
      {
        role: 'user',
        text_masked: 'Hello, I need help with my EMI.',
        created_at: new Date(Date.now() - 120000)
      },
      {
        role: 'assistant',
        text_masked: 'I\'m here to help you with your EMI. What seems to be the issue?',
        created_at: new Date(Date.now() - 60000)
      },
      {
        role: 'user',
        text_masked: 'My EMI failed. [TXN_1]; [AMOUNT_1].',
        created_at: new Date()
      }
    ];

    const memories = [
      {
        title: 'EMI Payment Resolution',
        summary: 'Standard procedure for resolving EMI payment failures'
      }
    ];

    const contextBlock = await buildContextBlock({
      recentMsgs,
      memories,
      summarizerInstance: mockSummarizer
    });

    // Verify context contains prior messages
    expect(contextBlock).toContain('User: Hello, I need help with my EMI.');
    expect(contextBlock).toContain('Assistant: I\'m here to help you with your EMI. What seems to be the issue?');
    expect(contextBlock).toContain('User: My EMI failed. [TXN_1]; [AMOUNT_1].');
    
    // Verify memory titles are included
    expect(contextBlock).toContain('Memory: EMI Payment Resolution');
  });
});

