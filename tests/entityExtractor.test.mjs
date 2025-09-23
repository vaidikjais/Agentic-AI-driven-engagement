/**
 * Tests for Entity Extractor
 */

import { describe, test, expect, beforeAll, afterAll } from "@jest/globals";
import {
  extractEntities,
  validateEntitiesWithDb,
  getRequiredEntities,
  hasRequiredEntities,
} from "../src/lib/entityExtractor.mjs";
import { MongoClient } from "mongodb";
import dotenv from "dotenv";

// Load environment variables
dotenv.config({ path: ".env.local" });

let client;
let db;

beforeAll(async () => {
  try {
    client = new MongoClient(
      process.env.MONGO_URI || "mongodb://localhost:27017/tvs_agentic"
    );
    await client.connect();
    db = client.db("tvs_agentic");
  } catch (error) {
    console.error("Failed to connect to MongoDB for tests:", error);
  }
});

afterAll(async () => {
  if (client) {
    await client.close();
  }
});

describe("Entity Extractor", () => {
  test("should extract TXN and AMOUNT entities", () => {
    const result = extractEntities("EMI failed [TXN_1] [AMOUNT_1]");

    expect(result.entities.txn).toBe("[TXN_1]");
    expect(result.entities.amount).toBe("[AMOUNT_1]");
    expect(result.entities.phone).toBeNull();
    expect(result.missing).toContain("PHONE");
  });

  test("should extract PHONE entity", () => {
    const result = extractEntities("Send OTP to [PHONE_1]");

    expect(result.entities.phone).toBe("[PHONE_1]");
    expect(result.entities.txn).toBeNull();
    expect(result.entities.amount).toBeNull();
    expect(result.missing).toContain("TXN");
    expect(result.missing).toContain("AMOUNT");
  });

  test("should extract entities from Hindi text", () => {
    const result = extractEntities("मेरी EMI failed [TXN_1] ₹1,540");

    expect(result.entities.txn).toBe("[TXN_1]");
    expect(result.entities.amount).toMatch(/₹1,540/);
    expect(result.entities.phone).toBeNull();
  });

  test("should extract entities from Tamil text", () => {
    const result = extractEntities("என் EMI payment failed TXN789012 ₹2000");

    expect(result.entities.txn).toMatch(/TXN789012/);
    expect(result.entities.amount).toMatch(/₹2000/);
    expect(result.entities.phone).toBeNull();
  });

  test("should handle missing entities", () => {
    const result = extractEntities("My EMI failed");

    expect(result.entities.txn).toBeNull();
    expect(result.entities.amount).toBeNull();
    expect(result.entities.phone).toBeNull();
    expect(result.missing).toContain("TXN");
    expect(result.missing).toContain("AMOUNT");
  });

  test("should extract phone number patterns", () => {
    const result = extractEntities("Call me at +919876543210");

    expect(result.entities.phone).toMatch(/\+919876543210/);
  });

  test("should extract amount with different formats", () => {
    const result1 = extractEntities("Amount is ₹1,500");
    const result2 = extractEntities("Amount is Rs. 2000");
    const result3 = extractEntities("Amount is INR 3000");

    expect(result1.entities.amount).toMatch(/₹1,500/);
    expect(result2.entities.amount).toMatch(/Rs\. 2000/);
    expect(result3.entities.amount).toMatch(/INR 3000/);
  });
});

describe("Entity Validation", () => {
  test("should validate entities against database", async () => {
    // This test requires MongoDB to be running with demo data
    const entities = { txn: "TXN123456", amount: "₹1540" };
    const validation = await validateEntitiesWithDb(entities, "U1001");

    expect(validation).toBeDefined();
    expect(validation.valid).toBeDefined();
  });
});

describe("Required Entities", () => {
  test("should return required entities for EMI_RECONCILE", () => {
    const required = getRequiredEntities("EMI_RECONCILE");
    expect(required).toContain("TXN");
    expect(required).toContain("AMOUNT");
  });

  test("should return required entities for OTP_NOT_RECEIVED", () => {
    const required = getRequiredEntities("OTP_NOT_RECEIVED");
    expect(required).toContain("PHONE");
  });

  test("should return empty array for unknown intent", () => {
    const required = getRequiredEntities("UNKNOWN_INTENT");
    expect(required).toEqual([]);
  });
});

describe("Entity Completeness", () => {
  test("should check if all required entities are present", () => {
    const entities = { txn: "[TXN_1]", amount: "[AMOUNT_1]" };
    const required = ["TXN", "AMOUNT"];

    expect(hasRequiredEntities(entities, required)).toBe(true);
  });

  test("should return false if required entities are missing", () => {
    const entities = { txn: "[TXN_1]" };
    const required = ["TXN", "AMOUNT"];

    expect(hasRequiredEntities(entities, required)).toBe(false);
  });
});
