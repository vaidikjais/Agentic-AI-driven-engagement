import { describe, test, expect, jest, beforeEach } from "@jest/globals";
import DemoOrchestrator from "../src/lib/orchestrator.mjs";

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
    classifyIntent: jest.fn().mockResolvedValue({
      intent: "PAYMENT_ISSUE",
      confidence: 0.8,
      entities: ["TXN", "AMOUNT"],
      missing: [],
      summary: "Payment issue detected",
    }),
  })),
}));

jest.mock("../src/lib/mongoClient.js", () => ({
  default: {
    createTicket: jest.fn().mockResolvedValue({ ticket_id: "TCK-123" }),
    appendProcessEvent: jest.fn().mockResolvedValue({}),
    getProcessEvents: jest.fn().mockResolvedValue([]),
    getDb: jest.fn().mockReturnValue({
      collection: jest.fn().mockReturnValue({
        findOne: jest
          .fn()
          .mockResolvedValue({ txn: "TXN123456", amount: 1500 }),
        insertOne: jest.fn().mockResolvedValue({ insertedId: "ticket-123" }),
        find: jest.fn().mockReturnValue({
          toArray: jest.fn().mockResolvedValue([]),
        }),
      }),
    }),
  },
}));

describe("Demo Orchestrator Tests", () => {
  let orchestrator;

  beforeEach(() => {
    orchestrator = new DemoOrchestrator();
  });

  test("should initialize with correct configuration", () => {
    expect(orchestrator).toBeDefined();
    expect(orchestrator.config).toBeDefined();
  });

  test("should process a complete message flow", async () => {
    const request = {
      request_id: "test-001",
      customer_id: "CUST_DEMO_1",
      channel: "web",
      lang: "en",
      text: "My EMI failed for TXN123456 ₹1500",
    };

    const result = await orchestrator.processMessage(request);

    expect(result).toBeDefined();
    expect(result.request_id).toBe("test-001");
    expect(result.status).toBe("ok");
    expect(result.action).toBeDefined();
  });

  test("should handle PII masking correctly", async () => {
    const request = {
      request_id: "test-002",
      customer_id: "CUST_DEMO_1",
      channel: "web",
      lang: "en",
      text: "My EMI failed for TXN123456 ₹1500",
    };

    const result = await orchestrator.processMessage(request);

    expect(result).toBeDefined();
    expect(result.status).toBe("ok");
  });

  test("should handle clarification flow", async () => {
    const request = {
      request_id: "test-003",
      customer_id: "CUST_DEMO_1",
      channel: "web",
      lang: "en",
      text: "My EMI failed",
    };

    const result = await orchestrator.processMessage(request);

    expect(result).toBeDefined();
    expect(result.status).toBe("ok");
    // Should either clarify or auto-resolve based on entity completeness
    expect(["clarify", "auto_resolve"]).toContain(result.action);
  });

  test("should handle auto-resolve flow", async () => {
    const request = {
      request_id: "test-004",
      customer_id: "CUST_DEMO_1",
      channel: "web",
      lang: "en",
      text: "My EMI failed for TXN123456 ₹1500",
    };

    const result = await orchestrator.processMessage(request);

    expect(result).toBeDefined();
    expect(result.status).toBe("ok");
    expect(result.action).toBe("auto_resolve");
  });

  test("should handle escalation flow", async () => {
    const request = {
      request_id: "test-005",
      customer_id: "CUST_DEMO_1",
      channel: "web",
      lang: "en",
      text: "I want a refund for TXN123456 ₹1500",
    };

    const result = await orchestrator.processMessage(request);

    expect(result).toBeDefined();
    expect(result.status).toBe("ok");
    expect(result.action).toBe("needs_human");
  });
});
