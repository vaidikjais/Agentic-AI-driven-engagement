/**
 * Unit tests for Entity Extractor
 */

import { describe, test, expect } from "@jest/globals";
import {
  extractEntities,
  hasEntity,
  getEntityCount,
  validateEntityCompleteness,
} from "../src/lib/entityExtractor.js";

describe("Entity Extractor", () => {
  describe("extractEntities", () => {
    test("should extract TXN and AMOUNT entities from English text", () => {
      const result = extractEntities("EMI failed [TXN_1] [AMOUNT_1]");

      expect(result.entities).toContain("TXN");
      expect(result.entities).toContain("AMOUNT");
      expect(result.missing).toContain("PHONE");
      expect(result.entities).toHaveLength(2);
      expect(result.missing).toHaveLength(1);
    });

    test("should extract PHONE entity from OTP request", () => {
      const result = extractEntities("Send OTP to [PHONE_1]");

      expect(result.entities).toContain("PHONE");
      expect(result.missing).toContain("TXN");
      expect(result.missing).toContain("AMOUNT");
      expect(result.entities).toHaveLength(1);
      expect(result.missing).toHaveLength(2);
    });

    test("should extract AMOUNT entity from amount mismatch", () => {
      const result = extractEntities("Wrong EMI shown ₹2000 instead of ₹1500");

      expect(result.entities).toContain("AMOUNT");
      expect(result.missing).toContain("TXN");
      expect(result.missing).toContain("PHONE");
      expect(result.entities).toHaveLength(1);
      expect(result.missing).toHaveLength(2);
    });

    test("should extract TXN and AMOUNT entities from Hindi text", () => {
      const result = extractEntities("मेरी EMI failed [TXN_1] [AMOUNT_1]");

      expect(result.entities).toContain("TXN");
      expect(result.entities).toContain("AMOUNT");
      expect(result.missing).toContain("PHONE");
      expect(result.entities).toHaveLength(2);
      expect(result.missing).toHaveLength(1);
    });

    test("should extract PHONE entity from Hindi OTP request", () => {
      const result = extractEntities("OTP नहीं आया [PHONE_1]");

      expect(result.entities).toContain("PHONE");
      expect(result.missing).toContain("TXN");
      expect(result.missing).toContain("AMOUNT");
      expect(result.entities).toHaveLength(1);
      expect(result.missing).toHaveLength(2);
    });

    test("should detect missing entities for incomplete message", () => {
      const result = extractEntities("My EMI failed");

      expect(result.entities).toHaveLength(0);
      expect(result.missing).toContain("TXN");
      expect(result.missing).toContain("AMOUNT");
      expect(result.missing).toContain("PHONE");
      expect(result.missing).toHaveLength(3);
    });

    test("should handle empty or invalid input", () => {
      expect(extractEntities("")).toEqual({
        entities: [],
        missing: ["TXN", "AMOUNT", "PHONE"],
      });
      expect(extractEntities(null)).toEqual({
        entities: [],
        missing: ["TXN", "AMOUNT", "PHONE"],
      });
      expect(extractEntities(undefined)).toEqual({
        entities: [],
        missing: ["TXN", "AMOUNT", "PHONE"],
      });
    });

    test("should detect entities with different patterns", () => {
      // Test TXN patterns
      expect(extractEntities("Transaction TXN123456 failed")).toEqual({
        entities: ["TXN"],
        missing: ["AMOUNT", "PHONE"],
      });

      // Test AMOUNT patterns
      expect(extractEntities("Amount ₹1500 is wrong")).toEqual({
        entities: ["AMOUNT"],
        missing: ["TXN", "PHONE"],
      });

      // Test PHONE patterns
      expect(extractEntities("Phone number 9876543210 not working")).toEqual({
        entities: ["PHONE"],
        missing: ["TXN", "AMOUNT"],
      });
    });
  });

  describe("hasEntity", () => {
    test("should correctly identify entity presence", () => {
      expect(hasEntity("EMI failed [TXN_1] [AMOUNT_1]", "TXN")).toBe(true);
      expect(hasEntity("EMI failed [TXN_1] [AMOUNT_1]", "AMOUNT")).toBe(true);
      expect(hasEntity("EMI failed [TXN_1] [AMOUNT_1]", "PHONE")).toBe(false);
    });

    test("should be case insensitive", () => {
      expect(hasEntity("EMI failed [TXN_1] [AMOUNT_1]", "txn")).toBe(true);
      expect(hasEntity("EMI failed [TXN_1] [AMOUNT_1]", "amount")).toBe(true);
    });
  });

  describe("getEntityCount", () => {
    test("should return correct entity count", () => {
      expect(getEntityCount("EMI failed [TXN_1] [AMOUNT_1]")).toBe(2);
      expect(getEntityCount("Send OTP to [PHONE_1]")).toBe(1);
      expect(getEntityCount("My EMI failed")).toBe(0);
      expect(getEntityCount("EMI failed [TXN_1] [AMOUNT_1] [PHONE_1]")).toBe(3);
    });
  });

  describe("validateEntityCompleteness", () => {
    test("should validate PAYMENT_ISSUE intent", () => {
      const result = validateEntityCompleteness(
        "EMI failed [TXN_1] [AMOUNT_1]",
        "PAYMENT_ISSUE"
      );

      expect(result.complete).toBe(true);
      expect(result.missing).toHaveLength(0);
      expect(result.found).toContain("TXN");
      expect(result.found).toContain("AMOUNT");
      expect(result.required).toEqual(["TXN", "AMOUNT"]);
    });

    test("should detect missing entities for PAYMENT_ISSUE", () => {
      const result = validateEntityCompleteness(
        "My EMI failed",
        "PAYMENT_ISSUE"
      );

      expect(result.complete).toBe(false);
      expect(result.missing).toContain("TXN");
      expect(result.missing).toContain("AMOUNT");
      expect(result.required).toEqual(["TXN", "AMOUNT"]);
    });

    test("should validate OTP_ISSUE intent", () => {
      const result = validateEntityCompleteness(
        "Send OTP to [PHONE_1]",
        "OTP_ISSUE"
      );

      expect(result.complete).toBe(true);
      expect(result.missing).toHaveLength(0);
      expect(result.found).toContain("PHONE");
      expect(result.required).toEqual(["PHONE"]);
    });

    test("should validate EMI_MISMATCH intent", () => {
      const result = validateEntityCompleteness(
        "Wrong EMI shown ₹2000 instead of ₹1500",
        "EMI_MISMATCH"
      );

      expect(result.complete).toBe(false); // Missing TXN
      expect(result.missing).toContain("TXN");
      expect(result.found).toContain("AMOUNT");
      expect(result.required).toEqual(["TXN", "AMOUNT"]);
    });

    test("should handle intents with no required entities", () => {
      const result = validateEntityCompleteness(
        "What is my balance?",
        "BALANCE_INQUIRY"
      );

      expect(result.complete).toBe(true);
      expect(result.missing).toHaveLength(0);
      expect(result.required).toEqual([]);
    });

    test("should handle unknown intent", () => {
      const result = validateEntityCompleteness(
        "EMI failed [TXN_1] [AMOUNT_1]",
        "UNKNOWN_INTENT"
      );

      expect(result.complete).toBe(true);
      expect(result.missing).toHaveLength(0);
      expect(result.required).toEqual([]);
    });
  });
});
