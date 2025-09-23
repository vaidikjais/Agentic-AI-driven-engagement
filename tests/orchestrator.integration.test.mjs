/**
 * Integration Tests for Demo Orchestrator
 */

import { describe, test, expect, beforeAll, afterAll } from "@jest/globals";
import DemoOrchestrator from "../src/lib/orchestrator.mjs";
import { MongoClient } from "mongodb";
import dotenv from "dotenv";

// Load environment variables
dotenv.config({ path: ".env.local" });

let client;
let db;
let orchestrator;

beforeAll(async () => {
  try {
    // Connect to MongoDB
    client = new MongoClient(
      process.env.MONGO_URI || "mongodb://localhost:27017/tvs_agentic"
    );
    await client.connect();
    db = client.db("tvs_agentic");

    // Initialize orchestrator
    orchestrator = new DemoOrchestrator();

    console.log("✅ Test setup completed");
  } catch (error) {
    console.error("❌ Test setup failed:", error);
    throw error;
  }
});

afterAll(async () => {
  if (client) {
    await client.close();
  }
});

describe("Demo Orchestrator Integration Tests", () => {
  test("should process EMI reconciliation scenario (auto-resolve)", async () => {
    const request = {
      request_id: "req_test_emi_reconcile",
      customer_id: "U1001",
      userId: "U1001",
      channel: "web",
      lang: "hi",
      text: "मेरी EMI failed; TXN123456; ₹1540",
    };

    const result = await orchestrator.processMessage(request);

    expect(result).toBeDefined();
    expect(result.request_id).toBe("req_test_emi_reconcile");
    expect(result.status).toBe("ok");
    expect(result.action).toBe("auto_resolve");
    expect(result.ticket_id).toBeDefined();
    expect(result.user_message).toBeDefined();
    expect(result.processing_time_ms).toBeGreaterThan(0);

    // Verify ticket was created
    const ticket = await db
      .collection("tickets")
      .findOne({ request_id: "req_test_emi_reconcile" });
    expect(ticket).toBeDefined();
    expect(ticket.status).toBe("resolved");
    expect(ticket.intent).toBe("EMI_RECONCILE");

    // Verify process events were logged
    const events = await db
      .collection("process_events")
      .find({ request_id: "req_test_emi_reconcile" })
      .toArray();
    expect(events.length).toBeGreaterThan(5);

    const eventSteps = events.map((e) => e.step);
    expect(eventSteps).toContain("pii_masked");
    expect(eventSteps).toContain("entity_extracted");
    expect(eventSteps).toContain("entity_validated");
    expect(eventSteps).toContain("classification");
    expect(eventSteps).toContain("rag_retrieved");
    expect(eventSteps).toContain("decision_made");
    expect(eventSteps).toContain("tool_called");
    expect(eventSteps).toContain("ticket_created");
    expect(eventSteps).toContain("final_response_sent");
  });

  test("should process OTP resend scenario (auto-resolve)", async () => {
    const request = {
      request_id: "req_test_otp_resend",
      customer_id: "U1002",
      userId: "U1002",
      channel: "web",
      lang: "en",
      text: "I didn't get the OTP.",
    };

    const result = await orchestrator.processMessage(request);

    expect(result).toBeDefined();
    expect(result.request_id).toBe("req_test_otp_resend");
    expect(result.status).toBe("ok");
    expect(result.action).toBe("auto_resolve");
    expect(result.ticket_id).toBeDefined();
    expect(result.user_message).toBeDefined();

    // Verify ticket was created
    const ticket = await db
      .collection("tickets")
      .findOne({ request_id: "req_test_otp_resend" });
    expect(ticket).toBeDefined();
    expect(ticket.intent).toBe("OTP_NOT_RECEIVED");
  });

  test("should process EMI change scenario (escalation)", async () => {
    const request = {
      request_id: "req_test_emi_change",
      customer_id: "U1003",
      userId: "U1003",
      channel: "web",
      lang: "ta",
      text: "Please change my EMI amount and waive the late fee",
    };

    const result = await orchestrator.processMessage(request);

    expect(result).toBeDefined();
    expect(result.request_id).toBe("req_test_emi_change");
    expect(result.status).toBe("ok");
    expect(result.action).toBe("needs_human");
    expect(result.ticket_id).toBeDefined();
    expect(result.user_message).toBeDefined();

    // Verify ticket was created
    const ticket = await db
      .collection("tickets")
      .findOne({ request_id: "req_test_emi_change" });
    expect(ticket).toBeDefined();
    expect(ticket.status).toBe("open");
    expect(ticket.intent).toBe("WAIVER_REQUEST");
  });

  test("should request clarification for incomplete information", async () => {
    const request = {
      request_id: "req_test_clarification",
      customer_id: "U1001",
      userId: "U1001",
      channel: "web",
      lang: "en",
      text: "My EMI failed", // Missing TXN and AMOUNT
    };

    const result = await orchestrator.processMessage(request);

    expect(result).toBeDefined();
    expect(result.request_id).toBe("req_test_clarification");
    expect(result.status).toBe("ok");
    expect(result.action).toBe("clarify");
    expect(result.clarification_message).toBeDefined();
    expect(result.clarification_message).toContain("transaction ID");
    expect(result.clarification_message).toContain("amount");

    // Verify clarification event was logged
    const events = await db
      .collection("process_events")
      .find({ request_id: "req_test_clarification" })
      .toArray();
    const clarificationEvent = events.find(
      (e) => e.step === "clarification_requested"
    );
    expect(clarificationEvent).toBeDefined();
    expect(clarificationEvent.detail.missing_entities).toContain("TXN");
    expect(clarificationEvent.detail.missing_entities).toContain("AMOUNT");
  });

  test("should handle errors gracefully", async () => {
    const request = {
      request_id: "req_test_error",
      customer_id: "INVALID_USER",
      userId: "INVALID_USER",
      channel: "web",
      lang: "en",
      text: "Test message",
    };

    const result = await orchestrator.processMessage(request);

    expect(result).toBeDefined();
    expect(result.request_id).toBe("req_test_error");
    expect(result.status).toBe("error");
    expect(result.action).toBe("needs_human");
    expect(result.user_message).toContain("error");

    // Verify error event was logged
    const events = await db
      .collection("process_events")
      .find({ request_id: "req_test_error" })
      .toArray();
    const errorEvent = events.find((e) => e.step === "error");
    expect(errorEvent).toBeDefined();
    expect(errorEvent.status).toBe("error");
  });

  test("should ensure idempotent process event logging", async () => {
    const request = {
      request_id: "req_test_idempotent",
      customer_id: "U1001",
      userId: "U1001",
      channel: "web",
      lang: "en",
      text: "Test message for idempotency",
    };

    // Process message twice
    await orchestrator.processMessage(request);
    await orchestrator.processMessage(request);

    // Verify no duplicate events
    const events = await db
      .collection("process_events")
      .find({ request_id: "req_test_idempotent" })
      .toArray();
    const eventSteps = events.map((e) => e.step);
    const uniqueSteps = [...new Set(eventSteps)];

    expect(eventSteps.length).toBe(uniqueSteps.length);
  });
});

describe("Intent Classification", () => {
  test("should classify EMI reconciliation intent", () => {
    const intent = orchestrator.classifyIntent("EMI failed TXN123456 ₹1540", {
      txn: "TXN123456",
      amount: "₹1540",
    });
    expect(intent).toBe("EMI_RECONCILE");
  });

  test("should classify OTP not received intent", () => {
    const intent = orchestrator.classifyIntent("I didn't get the OTP", {});
    expect(intent).toBe("OTP_NOT_RECEIVED");
  });

  test("should classify waiver request intent", () => {
    const intent = orchestrator.classifyIntent("Please waive the late fee", {});
    expect(intent).toBe("WAIVER_REQUEST");
  });

  test("should classify EMI change intent", () => {
    const intent = orchestrator.classifyIntent(
      "Please change my EMI amount",
      {}
    );
    expect(intent).toBe("EMI_CHANGE");
  });

  test("should classify balance inquiry intent", () => {
    const intent = orchestrator.classifyIntent(
      "What is my account balance?",
      {}
    );
    expect(intent).toBe("BALANCE_INQUIRY");
  });

  test("should default to payment issue intent", () => {
    const intent = orchestrator.classifyIntent("Some random message", {});
    expect(intent).toBe("PAYMENT_ISSUE");
  });
});
