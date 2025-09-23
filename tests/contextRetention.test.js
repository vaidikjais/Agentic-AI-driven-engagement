/**
 * Test context retention and phone validation functionality
 */

import { describe, test, expect, jest, beforeEach } from "@jest/globals";
import DemoOrchestrator from "../src/lib/orchestrator.mjs";
import { decideAction } from "../src/lib/decisionMaker.mjs";

// Mock the dependencies
jest.mock("@qdrant/js-client-rest", () => ({
  QdrantClient: jest.fn().mockImplementation(() => ({
    getCollections: jest.fn().mockResolvedValue({ collections: [] }),
    createCollection: jest.fn().mockResolvedValue({}),
    upsert: jest.fn().mockResolvedValue({}),
    search: jest.fn().mockResolvedValue({ points: [] }),
  })),
}));

jest.mock("../src/lib/aiClient.js", () => ({
  default: jest.fn().mockImplementation(() => ({
    mockMode: true,
    translateToEnglish: jest.fn().mockResolvedValue("Mock translation"),
    generate: jest.fn().mockResolvedValue({
      text: "Thank you for providing your phone number. However, the phone number you provided does not match the one registered in our system. Could you please provide the correct phone number?",
    }),
  })),
}));

jest.mock("../src/lib/mongoClient.js", () => ({
  default: {
    createTicket: jest.fn().mockResolvedValue({ ticket_id: "TCK-123" }),
    appendProcessEvent: jest.fn().mockResolvedValue({}),
    getProcessEvents: jest.fn().mockResolvedValue([]),
    db: {
      collection: jest.fn().mockReturnValue({
        insertOne: jest.fn().mockResolvedValue({}),
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              toArray: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      }),
    },
  },
}));

jest.mock("../src/lib/conversationClient.mjs", () => ({
  appendMessage: jest.fn().mockResolvedValue({}),
  fetchRecentMessages: jest.fn().mockResolvedValue([
    {
      role: "user",
      text_masked: "I need help with OTP",
      created_at: new Date(),
    },
    {
      role: "assistant",
      text_masked:
        "I'd be happy to help you with OTP. Could you please provide your phone number?",
      created_at: new Date(),
    },
  ]),
  hashText: jest.fn().mockReturnValue("mock_hash"),
}));

jest.mock("../src/lib/contextBuilder.mjs", () => ({
  buildContextBlock: jest
    .fn()
    .mockResolvedValue(
      "Previous conversation: User asked for OTP help. Assistant asked for phone number."
    ),
}));

jest.mock("../src/lib/summarizer.mjs", () => ({
  summarizer: {
    summarizeConversation: jest.fn().mockResolvedValue("Mock summary"),
  },
}));

describe("Context Retention and Phone Validation Tests", () => {
  let orchestrator;

  beforeEach(() => {
    orchestrator = new DemoOrchestrator();
  });

  test("should validate phone number against registered number", async () => {
    const result = await orchestrator.validatePhoneNumber(
      "9876543210",
      "+919876543210"
    );

    expect(result.valid).toBe(true);
    expect(result.reason).toBe("Phone number matches registered number");
  });

  test("should reject invalid phone number", async () => {
    const result = await orchestrator.validatePhoneNumber(
      "9876543210",
      "+919876543211"
    );

    expect(result.valid).toBe(false);
    expect(result.reason).toBe("Phone number does not match registered number");
  });

  test("should handle phone validation in decision making", () => {
    const decision = decideAction({
      intent: "OTP_NOT_RECEIVED",
      confidence: 0.9,
      entities: { phone: "9876543210" },
      validation: {
        valid: true,
        phoneValidation: {
          valid: false,
          reason: "Phone number does not match registered number",
        },
      },
      ragDocs: [],
      mappedUser: {
        userDoc: {
          name: "Test User",
          phone: "+919876543211",
        },
      },
    });

    expect(decision.action).toBe("clarify");
    expect(decision.phoneValidationError).toBe(true);
    expect(decision.missingInfo).toBe("correct_phone");
  });

  test("should process message with context retention", async () => {
    const request = {
      request_id: "test-context-001",
      customer_id: "CUST-123",
      channel: "web",
      lang: "en",
      text: "My phone number is 9876543210",
      userId: "demo-user-001",
      mappedUser: {
        userId: "demo-user-001",
        userDoc: {
          name: "Test User",
          phone: "+919876543211", // Different phone number
        },
      },
    };

    const result = await orchestrator.processMessage(request);

    expect(result).toBeDefined();
    expect(result.request_id).toBe("test-context-001");
    expect(result.status).toBe("ok");
    expect(result.session_id).toBeDefined();
    expect(result.user_id).toBe("demo-user-001");
  });

  test("should generate session ID for user", () => {
    const sessionId = orchestrator.generateSessionId("demo-user-001");

    expect(sessionId).toMatch(/^session_demo-user-001_/);
    expect(sessionId).toContain("demo-user-001");
  });
});
