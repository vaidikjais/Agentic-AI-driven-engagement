/**
 * Tests for Decision Maker
 */

import { describe, test, expect } from "@jest/globals";
import {
  decideAction,
  generateClarificationMessage,
  validateDecisionResult,
} from "../src/lib/decisionMaker.mjs";

describe("Decision Maker", () => {
  test("should auto-resolve EMI reconciliation with gateway captured and ledger not posted", () => {
    const params = {
      intent: "EMI_RECONCILE",
      confidence: 0.9,
      entities: { txn: "TXN123456", amount: "₹1540" },
      validation: {
        valid: true,
        details: {
          gateway_status: "CAPTURED",
          ledger_posted: false,
        },
      },
      ragDocs: [{ score: 0.8, tags: ["emi", "reconcile"] }],
    };

    const decision = decideAction(params);

    expect(decision.action).toBe("auto_resolve");
    expect(decision.tool).toBe("triggerReconciliation");
    expect(decision.confidence).toBe(0.95);
    expect(decision.explanation).toContain("Gateway captured");
  });

  test("should auto-resolve OTP not received", () => {
    const params = {
      intent: "OTP_NOT_RECEIVED",
      confidence: 0.8,
      entities: { phone: "+919876543210" },
      validation: { valid: true, details: {} },
      ragDocs: [],
    };

    const decision = decideAction(params);

    expect(decision.action).toBe("auto_resolve");
    expect(decision.tool).toBe("resendOTP");
    expect(decision.confidence).toBe(0.95);
  });

  test("should escalate waiver request", () => {
    const params = {
      intent: "WAIVER_REQUEST",
      confidence: 0.9,
      entities: { txn: "TXN123456", amount: "₹1540" },
      validation: { valid: true, details: {} },
      ragDocs: [],
    };

    const decision = decideAction(params);

    expect(decision.action).toBe("needs_human");
    expect(decision.tool).toBeNull();
    expect(decision.confidence).toBeGreaterThanOrEqual(0.8);
  });

  test("should escalate EMI change request", () => {
    const params = {
      intent: "EMI_CHANGE",
      confidence: 0.9,
      entities: { txn: "TXN123456", amount: "₹1540" },
      validation: { valid: true, details: {} },
      ragDocs: [],
    };

    const decision = decideAction(params);

    expect(decision.action).toBe("needs_human");
    expect(decision.tool).toBeNull();
  });

  test("should escalate when sensitive tags are present in RAG docs", () => {
    const params = {
      intent: "PAYMENT_ISSUE",
      confidence: 0.9,
      entities: { txn: "TXN123456", amount: "₹1540" },
      validation: { valid: true, details: {} },
      ragDocs: [{ score: 0.8, tags: ["sensitive", "escalation"] }],
    };

    const decision = decideAction(params);

    expect(decision.action).toBe("needs_human");
    expect(decision.tool).toBeNull();
  });

  test("should request clarification for low confidence", () => {
    const params = {
      intent: "PAYMENT_ISSUE",
      confidence: 0.5, // Below threshold
      entities: { txn: "TXN123456" },
      validation: { valid: true, details: {} },
      ragDocs: [],
    };

    const decision = decideAction(params);

    expect(decision.action).toBe("clarify");
    expect(decision.tool).toBeNull();
    expect(decision.missing).toBeDefined();
  });

  test("should default to needs_human for unknown cases", () => {
    const params = {
      intent: "UNKNOWN_INTENT",
      confidence: 0.9,
      entities: {},
      validation: { valid: true, details: {} },
      ragDocs: [],
    };

    const decision = decideAction(params);

    expect(decision.action).toBe("needs_human");
    expect(decision.tool).toBeNull();
  });
});

describe("Clarification Message Generation", () => {
  test("should generate clarification message in English", () => {
    const message = generateClarificationMessage(["TXN", "AMOUNT"], "en");
    expect(message).toContain("transaction ID");
    expect(message).toContain("amount");
  });

  test("should generate clarification message in Hindi", () => {
    const message = generateClarificationMessage(["TXN", "AMOUNT"], "hi");
    expect(message).toContain("लेनदेन ID");
    expect(message).toContain("राशि");
  });

  test("should generate clarification message in Tamil", () => {
    const message = generateClarificationMessage(["PHONE"], "ta");
    expect(message).toContain("தொலைபேசி எண்");
  });

  test("should default to English for unknown language", () => {
    const message = generateClarificationMessage(["TXN"], "unknown");
    expect(message).toContain("transaction ID");
  });
});

describe("Decision Result Validation", () => {
  test("should validate correct decision result", () => {
    const result = {
      action: "auto_resolve",
      confidence: 0.9,
      explanation: "Test explanation",
    };

    expect(validateDecisionResult(result)).toBe(true);
  });

  test("should reject invalid action", () => {
    const result = {
      action: "invalid_action",
      confidence: 0.9,
      explanation: "Test explanation",
    };

    expect(validateDecisionResult(result)).toBe(false);
  });

  test("should reject invalid confidence", () => {
    const result = {
      action: "auto_resolve",
      confidence: 1.5, // Invalid confidence
      explanation: "Test explanation",
    };

    expect(validateDecisionResult(result)).toBe(false);
  });

  test("should reject missing required fields", () => {
    const result = {
      action: "auto_resolve",
      // Missing confidence and explanation
    };

    expect(validateDecisionResult(result)).toBe(false);
  });
});
