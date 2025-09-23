/**
 * Unit tests for demo orchestrator decision rules and logic
 */

import { describe, test, expect, jest } from "@jest/globals";

// Mock dependencies before importing
jest.mock("../src/lib/aiClient.js");
jest.mock("../src/lib/rag.js");
jest.mock("../src/lib/mongoClient.js");

// Mock qdrant-client
jest.mock("@qdrant/js-client-rest", () => ({
  QdrantClient: jest.fn().mockImplementation(() => ({
    getCollections: jest.fn().mockResolvedValue({ collections: [] }),
    createCollection: jest.fn().mockResolvedValue({}),
    upsert: jest.fn().mockResolvedValue({}),
    search: jest.fn().mockResolvedValue([]),
  })),
}));

import DemoOrchestrator from "../src/lib/orchestrator.mjs";

describe("Orchestrator Decision Rules Tests", () => {
  let orchestrator;

  beforeEach(() => {
    orchestrator = new DemoOrchestrator();
  });

  describe("makeDecision", () => {
    test("should escalate sensitive intents regardless of confidence", () => {
      const classification = {
        intent: "REFUND",
        confidence: 0.95,
        recommended_action: "auto_resolve",
      };
      const ragContext = [];

      const decision = orchestrator.makeDecision(classification, ragContext);

      expect(decision.action).toBe("needs_human");
      expect(decision.reasoning).toContain("Sensitive intent");
    });

    test("should escalate WAIVER_REQUEST intent", () => {
      const classification = {
        intent: "WAIVER_REQUEST",
        confidence: 0.9,
        recommended_action: "auto_resolve",
      };
      const ragContext = [];

      const decision = orchestrator.makeDecision(classification, ragContext);

      expect(decision.action).toBe("needs_human");
      expect(decision.reasoning).toContain("WAIVER_REQUEST");
    });

    test("should escalate EMI_CHANGE intent", () => {
      const classification = {
        intent: "EMI_CHANGE",
        confidence: 0.85,
        recommended_action: "auto_resolve",
      };
      const ragContext = [];

      const decision = orchestrator.makeDecision(classification, ragContext);

      expect(decision.action).toBe("needs_human");
      expect(decision.reasoning).toContain("EMI_CHANGE");
    });

    test("should auto-resolve high confidence non-sensitive intents", () => {
      const classification = {
        intent: "BALANCE_INQUIRY",
        confidence: 0.85,
        recommended_action: "auto_resolve",
      };
      const ragContext = [];

      const decision = orchestrator.makeDecision(classification, ragContext);

      expect(decision.action).toBe("auto_resolve");
      expect(decision.reasoning).toContain("High confidence");
    });

    test("should clarify medium confidence intents", () => {
      const classification = {
        intent: "GENERAL_INQUIRY",
        confidence: 0.7,
        recommended_action: "clarify",
      };
      const ragContext = [];

      const decision = orchestrator.makeDecision(classification, ragContext);

      expect(decision.action).toBe("clarify");
      expect(decision.reasoning).toContain("Medium confidence");
    });

    test("should escalate low confidence intents", () => {
      const classification = {
        intent: "UNKNOWN_INTENT",
        confidence: 0.4,
        recommended_action: "needs_human",
      };
      const ragContext = [];

      const decision = orchestrator.makeDecision(classification, ragContext);

      expect(decision.action).toBe("needs_human");
      expect(decision.reasoning).toContain("Low confidence");
    });

    test("should handle confidence at threshold boundaries", () => {
      // Test at auto-resolve threshold (0.8)
      const highConfidence = {
        intent: "PAYMENT_ISSUE",
        confidence: 0.8,
        recommended_action: "auto_resolve",
      };
      const highDecision = orchestrator.makeDecision(highConfidence, []);
      expect(highDecision.action).toBe("auto_resolve");

      // Test just below auto-resolve threshold
      const mediumConfidence = {
        intent: "PAYMENT_ISSUE",
        confidence: 0.79,
        recommended_action: "auto_resolve",
      };
      const mediumDecision = orchestrator.makeDecision(mediumConfidence, []);
      expect(mediumDecision.action).toBe("clarify");

      // Test at clarify threshold (0.6)
      const clarifyConfidence = {
        intent: "GENERAL_INQUIRY",
        confidence: 0.6,
        recommended_action: "clarify",
      };
      const clarifyDecision = orchestrator.makeDecision(clarifyConfidence, []);
      expect(clarifyDecision.action).toBe("clarify");

      // Test just below clarify threshold
      const lowConfidence = {
        intent: "GENERAL_INQUIRY",
        confidence: 0.59,
        recommended_action: "needs_human",
      };
      const lowDecision = orchestrator.makeDecision(lowConfidence, []);
      expect(lowDecision.action).toBe("needs_human");
    });
  });

  describe("determineTools", () => {
    test("should return payment tool for PAYMENT_ISSUE intent", () => {
      const classification = {
        intent: "PAYMENT_ISSUE",
        confidence: 0.9,
      };

      const tools = orchestrator.determineTools(
        classification.intent,
        classification
      );

      expect(tools).toHaveLength(1);
      expect(tools[0].tool).toBe("payment");
      expect(tools[0].action).toBe("check_payment_status");
    });

    test("should return payment tool for PAYMENT_RETRY intent", () => {
      const classification = {
        intent: "PAYMENT_RETRY",
        confidence: 0.9,
      };

      const tools = orchestrator.determineTools(
        classification.intent,
        classification
      );

      expect(tools).toHaveLength(1);
      expect(tools[0].tool).toBe("payment");
      expect(tools[0].action).toBe("retry_failed_payment");
    });

    test("should return reconciliation tool for BALANCE_INQUIRY intent", () => {
      const classification = {
        intent: "BALANCE_INQUIRY",
        confidence: 0.9,
      };

      const tools = orchestrator.determineTools(
        classification.intent,
        classification
      );

      expect(tools).toHaveLength(1);
      expect(tools[0].tool).toBe("reconciliation");
      expect(tools[0].action).toBe("check_balance");
    });

    test("should return OTP tool for OTP_REQUEST intent", () => {
      const classification = {
        intent: "OTP_REQUEST",
        confidence: 0.9,
      };

      const tools = orchestrator.determineTools(
        classification.intent,
        classification
      );

      expect(tools).toHaveLength(1);
      expect(tools[0].tool).toBe("otp");
      expect(tools[0].action).toBe("generate_otp");
    });

    test("should return reconciliation tool for TRANSACTION_VERIFICATION intent", () => {
      const classification = {
        intent: "TRANSACTION_VERIFICATION",
        confidence: 0.9,
      };

      const tools = orchestrator.determineTools(
        classification.intent,
        classification
      );

      expect(tools).toHaveLength(1);
      expect(tools[0].tool).toBe("reconciliation");
      expect(tools[0].action).toBe("verify_transaction");
    });

    test("should return empty array for unknown intents", () => {
      const classification = {
        intent: "UNKNOWN_INTENT",
        confidence: 0.9,
      };

      const tools = orchestrator.determineTools(
        classification.intent,
        classification
      );

      expect(tools).toHaveLength(0);
    });

    test("should return empty array for general inquiry intents", () => {
      const classification = {
        intent: "GENERAL_INQUIRY",
        confidence: 0.9,
      };

      const tools = orchestrator.determineTools(
        classification.intent,
        classification
      );

      expect(tools).toHaveLength(0);
    });
  });

  describe("restorePIIInParams", () => {
    test("should restore PII tokens in tool parameters", () => {
      const params = {
        customer_id: "[CUSTOMER_ID]",
        transaction_id: "[TXN_1]",
        amount: "[AMOUNT_1]",
        phone_number: "[PHONE_1]",
      };

      const tokens = {
        "[TXN_1]": "TXN123456",
        "[AMOUNT_1]": "₹1500",
        "[PHONE_1]": "9876543210",
      };

      const request = {
        customer_id: "CUST-12345",
      };

      const result = orchestrator.restorePIIInParams(params, tokens, request);

      expect(result.customer_id).toBe("CUST-12345");
      expect(result.transaction_id).toBe("TXN123456");
      expect(result.amount).toBe("₹1500");
      expect(result.phone_number).toBe("9876543210");
    });

    test("should handle parameters without PII tokens", () => {
      const params = {
        customer_id: "[CUSTOMER_ID]",
        action: "check_balance",
      };

      const tokens = {};
      const request = {
        customer_id: "CUST-12345",
      };

      const result = orchestrator.restorePIIInParams(params, tokens, request);

      expect(result.customer_id).toBe("CUST-12345");
      expect(result.action).toBe("check_balance");
    });

    test("should handle empty tokens object", () => {
      const params = {
        customer_id: "[CUSTOMER_ID]",
        transaction_id: "[TXN_1]",
      };

      const tokens = {};
      const request = {
        customer_id: "CUST-12345",
      };

      const result = orchestrator.restorePIIInParams(params, tokens, request);

      expect(result.customer_id).toBe("CUST-12345");
      expect(result.transaction_id).toBe("[TXN_1]"); // Should remain unchanged
    });
  });

  describe("Configuration", () => {
    test("should use default thresholds when env vars not set", () => {
      // Save original env vars
      const originalAutoResolve = process.env.AUTO_RESOLVE_THRESHOLD;
      const originalClarify = process.env.CLARIFY_THRESHOLD;

      // Clear env vars
      delete process.env.AUTO_RESOLVE_THRESHOLD;
      delete process.env.CLARIFY_THRESHOLD;

      // Create new orchestrator
      const newOrchestrator = new Orchestrator();

      expect(newOrchestrator.config.autoResolveThreshold).toBe(0.8);
      expect(newOrchestrator.config.clarifyThreshold).toBe(0.6);

      // Restore env vars
      if (originalAutoResolve)
        process.env.AUTO_RESOLVE_THRESHOLD = originalAutoResolve;
      if (originalClarify) process.env.CLARIFY_THRESHOLD = originalClarify;
    });

    test("should use custom thresholds from env vars", () => {
      // Save original env vars
      const originalAutoResolve = process.env.AUTO_RESOLVE_THRESHOLD;
      const originalClarify = process.env.CLARIFY_THRESHOLD;

      // Set custom thresholds
      process.env.AUTO_RESOLVE_THRESHOLD = "0.9";
      process.env.CLARIFY_THRESHOLD = "0.7";

      // Create new orchestrator
      const newOrchestrator = new Orchestrator();

      expect(newOrchestrator.config.autoResolveThreshold).toBe(0.9);
      expect(newOrchestrator.config.clarifyThreshold).toBe(0.7);

      // Restore env vars
      if (originalAutoResolve)
        process.env.AUTO_RESOLVE_THRESHOLD = originalAutoResolve;
      if (originalClarify) process.env.CLARIFY_THRESHOLD = originalClarify;
    });

    test("should have correct sensitive intents list", () => {
      expect(orchestrator.config.sensitiveIntents).toEqual([
        "WAIVER_REQUEST",
        "EMI_CHANGE",
        "REFUND",
      ]);
    });
  });
});
