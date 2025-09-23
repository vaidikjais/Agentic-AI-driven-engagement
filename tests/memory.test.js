#!/usr/bin/env node

/**
 * Memory System Tests for TVS Credit Agentic Ticketing
 *
 * Tests conversation memory, semantic memory, and PII safety
 */

import { describe, test, expect, beforeEach, afterAll } from "@jest/globals";
import {
  initMemoryClients,
  appendConversation,
  getConversation,
  createMemory,
  retrieveMemories,
  listMemories,
  closeMemoryClients,
} from "../src/lib/memoryClient.mjs";
import {
  buildConversationSummary,
  isMemoryCandidate,
  generateMemoryTitle,
  generateMemoryTags,
} from "../src/lib/summarizer.mjs";
import { containsPII } from "../src/lib/piiMask.js";

// Mock environment for testing
process.env.MEMORY_ENABLED = "true";
process.env.MONGO_URI = "mongodb://localhost:27017/tvs_agentic_test";
process.env.QDRANT_URL = "http://localhost:6333";

describe("Memory System Tests", () => {
  const testUserId = "TEST_USER_001";
  const testDemoUserId = "U1001";
  const testRequestId = "test_req_001";

  beforeEach(async () => {
    // Initialize memory clients for each test
    try {
      await initMemoryClients();
    } catch (error) {
      console.warn("Memory clients not available for testing:", error.message);
    }
  });

  afterAll(async () => {
    await closeMemoryClients();
  });

  describe("Conversation Memory", () => {
    test("should append and retrieve conversation messages", async () => {
      const conversationData = {
        request_id: testRequestId,
        user_id: testUserId,
        demo_user_id: testDemoUserId,
        masked_text: "My EMI payment failed for [TXN_1] [AMOUNT_1]",
        tokens: { "[TXN_1]": "TXN123456", "[AMOUNT_1]": "₹1540" },
        direction: "inbound",
        lang: "en",
        intent: "EMI_RECONCILE",
        entities: ["TXN", "AMOUNT"],
        ts: new Date(),
      };

      // Append conversation
      const result = await appendConversation(conversationData);
      expect(result).toBeDefined();

      // Retrieve conversation
      const conversations = await getConversation({
        user_id: testUserId,
        demo_user_id: testDemoUserId,
        limit: 5,
      });

      expect(conversations).toHaveLength(1);
      expect(conversations[0].masked_text).toBe(conversationData.masked_text);
      expect(conversations[0].direction).toBe("inbound");
      expect(conversations[0].intent).toBe("EMI_RECONCILE");
    });

    test("should handle multiple conversation messages", async () => {
      const messages = [
        {
          request_id: `${testRequestId}_1`,
          user_id: testUserId,
          masked_text: "My EMI payment failed for [TXN_1]",
          direction: "inbound",
          lang: "en",
          intent: "EMI_RECONCILE",
          entities: ["TXN"],
          ts: new Date(Date.now() - 10000),
        },
        {
          request_id: `${testRequestId}_2`,
          user_id: testUserId,
          masked_text: "I've processed your payment retry request",
          direction: "outbound",
          lang: "en",
          intent: "EMI_RECONCILE",
          entities: [],
          ts: new Date(),
        },
      ];

      // Append multiple messages
      for (const msg of messages) {
        await appendConversation(msg);
      }

      // Retrieve conversations
      const conversations = await getConversation({
        user_id: testUserId,
        limit: 10,
      });

      expect(conversations).toHaveLength(2);
      expect(conversations[0].direction).toBe("inbound");
      expect(conversations[1].direction).toBe("outbound");
    });
  });

  describe("Semantic Memory", () => {
    test("should create and retrieve memory entries", async () => {
      const memoryData = {
        user_id: testUserId,
        title: "EMI Payment Resolution - Test",
        summary:
          "Successfully resolved EMI payment failure for transaction TXN123456",
        tags: ["emi", "payment", "resolved"],
        intent: "EMI_RECONCILE",
        ts: new Date(),
      };

      // Create memory
      const memoryId = await createMemory(memoryData);
      expect(memoryId).toBeDefined();

      // List memories
      const memories = await listMemories(testUserId, 5);
      expect(memories.length).toBeGreaterThan(0);

      const createdMemory = memories.find((m) => m.memory_id === memoryId);
      expect(createdMemory).toBeDefined();
      expect(createdMemory.title).toBe(memoryData.title);
      expect(createdMemory.summary).toBe(memoryData.summary);
    });

    test("should perform semantic search on memories", async () => {
      // Create test memories
      const testMemories = [
        {
          user_id: testUserId,
          title: "EMI Payment Issue",
          summary:
            "Customer reported EMI payment failure for transaction TXN123456",
          tags: ["emi", "payment"],
          intent: "EMI_RECONCILE",
        },
        {
          user_id: testUserId,
          title: "OTP Not Received",
          summary: "Customer did not receive OTP for transaction verification",
          tags: ["otp", "verification"],
          intent: "OTP_NOT_RECEIVED",
        },
      ];

      for (const memory of testMemories) {
        await createMemory(memory);
      }

      // Search for EMI-related memories
      const results = await retrieveMemories("EMI payment failed TXN123456", {
        topK: 3,
      });

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].title).toContain("EMI");
      expect(results[0].score).toBeGreaterThan(0);
    });
  });

  describe("Conversation Summarization", () => {
    test("should build conversation summary from messages", () => {
      const messages = [
        {
          direction: "inbound",
          masked_text: "My EMI payment failed for [TXN_1] [AMOUNT_1]",
          intent: "EMI_RECONCILE",
          entities: ["TXN", "AMOUNT"],
          ts: new Date(Date.now() - 10000),
        },
        {
          direction: "outbound",
          masked_text: "I've initiated payment retry for your transaction",
          intent: "EMI_RECONCILE",
          entities: [],
          ts: new Date(),
        },
      ];

      const summary = buildConversationSummary(messages);
      expect(summary).toBeDefined();
      expect(summary).toContain("EMI");
      expect(summary).toContain("TXN");
      expect(summary).toContain("AMOUNT");
    });

    test("should identify memory candidates", () => {
      const messages = [
        {
          direction: "inbound",
          masked_text: "My EMI payment failed",
          intent: "EMI_RECONCILE",
          entities: ["TXN", "AMOUNT"],
        },
      ];

      expect(isMemoryCandidate(messages, "auto_resolve")).toBe(true);
      expect(isMemoryCandidate(messages, "needs_human")).toBe(false);
      expect(isMemoryCandidate([], "auto_resolve")).toBe(false);
    });

    test("should generate memory titles and tags", () => {
      const messages = [
        {
          masked_text: "EMI payment failed for [TXN_1]",
          intent: "EMI_RECONCILE",
          entities: ["TXN", "AMOUNT"],
          ts: new Date(),
        },
      ];

      const title = generateMemoryTitle(messages, "EMI_RECONCILE");
      const tags = generateMemoryTags(messages, "EMI_RECONCILE");

      expect(title).toContain("EMI");
      expect(tags).toContain("emi_reconcile");
      expect(tags).toContain("txn");
      expect(tags).toContain("amount");
    });
  });

  describe("PII Safety", () => {
    test("should not contain PII in conversation data", () => {
      const maskedText = "My EMI payment failed for [TXN_1] [AMOUNT_1]";
      expect(containsPII(maskedText)).toBe(false);
    });

    test("should detect PII in unmasked text", () => {
      const unmaskedText = "My EMI payment failed for TXN123456 ₹1540";
      expect(containsPII(unmaskedText)).toBe(true);
    });

    test("should ensure conversation summaries are PII-safe", () => {
      const messages = [
        {
          direction: "inbound",
          masked_text: "My EMI payment failed for [TXN_1] [AMOUNT_1]",
          intent: "EMI_RECONCILE",
          entities: ["TXN", "AMOUNT"],
          ts: new Date(),
        },
      ];

      const summary = buildConversationSummary(messages);
      expect(containsPII(summary)).toBe(false);
    });
  });

  describe("Memory System Integration", () => {
    test("should handle memory system when disabled", async () => {
      // Temporarily disable memory
      const originalEnabled = process.env.MEMORY_ENABLED;
      process.env.MEMORY_ENABLED = "false";

      try {
        // These should return empty arrays/null when disabled
        const conversations = await getConversation({ user_id: testUserId });
        const memories = await listMemories(testUserId);
        const searchResults = await retrieveMemories("test query");

        expect(conversations).toEqual([]);
        expect(memories).toEqual([]);
        expect(searchResults).toEqual([]);
      } finally {
        // Restore original setting
        process.env.MEMORY_ENABLED = originalEnabled;
      }
    });

    test("should handle errors gracefully", async () => {
      // Test with invalid data
      const invalidData = {
        request_id: null,
        user_id: null,
        masked_text: null,
        direction: "invalid",
        lang: "en",
        intent: null,
        entities: null,
        ts: new Date(),
      };

      // Should not throw error
      await expect(appendConversation(invalidData)).resolves.not.toThrow();
    });
  });
});
