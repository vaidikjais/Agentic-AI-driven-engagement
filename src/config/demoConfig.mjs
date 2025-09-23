/**
 * Demo Configuration for TVS Credit Agentic Ticketing System
 *
 * This file contains configuration constants for the three-scenario demo
 * to ensure deterministic and high-accuracy behavior.
 */

export const DEMO = {
  // RAG Configuration
  TOP_K: 3,
  EVIDENCE_SCORE_THRESHOLD: 0.65,

  // Decision Thresholds
  CLARIFY_THRESHOLD: 0.6,
  AUTO_RESOLVE_CONFIDENCE: 0.8,

  // Process Configuration
  PROCESS_POLL_INTERVAL_MS: 1000,

  // Database Configuration
  QDRANT_COLLECTION: "tvs_reference_demo",

  // Tool Configuration
  MOCK_TOOLS_ENABLED: true,

  // Demo Users
  DEMO_USERS: [
    {
      user_id: "U1001",
      name: "Ramesh Kumar",
      phone: "+919876543210",
      preferred_lang: "hi",
    },
    {
      user_id: "U1002",
      name: "Jyoti Sharma",
      phone: "+919812345678",
      preferred_lang: "en",
    },
    {
      user_id: "U1003",
      name: "Prakash Reddy",
      phone: "+919800112233",
      preferred_lang: "ta",
    },
  ],

  // Demo Transaction
  DEMO_TRANSACTION: {
    txn: "TXN123456",
    user_id: "U1001",
    amount: 1540,
    gateway_status: "CAPTURED",
    ledger_posted: false,
    last_checked: new Date(),
  },

  // Process Event Steps (for consistency)
  PROCESS_STEPS: {
    PII_MASKED: "pii_masked",
    USER_MAPPED: "user_mapped",
    LANGUAGE_DETECTED: "language_detected",
    TRANSLATION_TO_ENGLISH: "translation_to_english",
    ENTITY_EXTRACTED: "entity_extracted",
    ENTITY_VALIDATED: "entity_validated",
    CLASSIFICATION: "classification",
    RAG_RETRIEVED: "rag_retrieved",
    DECISION_MADE: "decision_made",
    TOOL_CALLED: "tool_called",
    TICKET_CREATED: "ticket_created",
    TRANSLATION_TO_USER_LANG: "translation_to_user_lang",
    FINAL_RESPONSE_SENT: "final_response_sent",
    CLARIFICATION_REQUESTED: "clarification_requested",
    OPERATOR_ACTION: "operator_action",
  },
};

export default DEMO;
