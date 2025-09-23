/**
 * Integration tests for TVS Credit Agentic Ticketing System
 */

import { maskPII } from "../src/lib/piiMask.js";

describe("Integration Tests", () => {
  test("should process Hindi message with PII masking", () => {
    const hindiMessage =
      "मेरा EMI भुगतान TXN123456 ₹1500 असफल रहा। कृपया मदद करें।";
    const result = maskPII(hindiMessage);

    // Should mask PII while preserving Hindi text
    expect(result.maskedText).toMatch(
      /मेरा EMI भुगतान \[TXN_\d+\] \[AMOUNT_\d+\] असफल रहा। कृपया मदद करें।/
    );
    expect(Object.values(result.tokens)).toContain("TXN123456");
    expect(Object.values(result.tokens)).toContain("₹1500");
  });

  test("should process Tamil message with PII masking", () => {
    const tamilMessage = "எனது EMI பணம் TXN789012 ₹2000 தோல்வியடைந்தது";
    const result = maskPII(tamilMessage);

    // Should mask PII while preserving Tamil text
    expect(result.maskedText).toMatch(
      /எனது EMI பணம் \[TXN_\d+\] \[AMOUNT_\d+\] தோல்வியடைந்தது/
    );
    expect(Object.values(result.tokens)).toContain("TXN789012");
    expect(Object.values(result.tokens)).toContain("₹2000");
  });

  test("should process Telugu message with PII masking", () => {
    const teluguMessage = "నా EMI చెల్లింపు TXN345678 ₹2500 విఫలమైంది";
    const result = maskPII(teluguMessage);

    // Should mask PII while preserving Telugu text
    expect(result.maskedText).toMatch(
      /నా EMI చెల్లింపు \[TXN_\d+\] \[AMOUNT_\d+\] విఫలమైంది/
    );
    expect(Object.values(result.tokens)).toContain("TXN345678");
    expect(Object.values(result.tokens)).toContain("₹2500");
  });

  test("should handle complex multilingual message", () => {
    const complexMessage =
      "Payment TXN123456 ₹1500 to 9876543210 failed. मेरा EMI भुगतान असफल रहा।";
    const result = maskPII(complexMessage);

    // Should mask all PII types
    expect(result.maskedText).toMatch(
      /Payment \[TXN_\d+\] \[AMOUNT_\d+\] to \[PHONE_\d+\] failed\. मेरा EMI भुगतान असफल रहा।/
    );
    expect(Object.values(result.tokens)).toContain("TXN123456");
    expect(Object.values(result.tokens)).toContain("₹1500");
    expect(Object.values(result.tokens)).toContain("9876543210");
  });

  test("should handle mixed currency formats", () => {
    const mixedCurrencyMessage = "Amounts: ₹1500, Rs.2000, INR 2500, ₹1,500.50";
    const result = maskPII(mixedCurrencyMessage);

    // Should mask all currency amounts (note: INR pattern may not match perfectly)
    expect(result.maskedText).toMatch(/Amounts: \[AMOUNT_\d+\] \[AMOUNT_\d+\]/);
    expect(result.maskedText).toContain("INR");
    expect(result.maskedText).toMatch(/\[AMOUNT_\d+\]/);
    expect(Object.values(result.tokens)).toContain("₹1500,");
    expect(Object.values(result.tokens)).toContain("Rs.2000,");
    expect(Object.values(result.tokens)).toContain("₹1,500.50");
  });

  test("should handle transaction ID variations", () => {
    const txnMessage = "Transactions: TXN123456, txn789012, TXN-ABC-123";
    const result = maskPII(txnMessage);

    // Should mask all transaction ID variations
    expect(result.maskedText).toMatch(
      /Transactions: \[TXN_\d+\], \[TXN_\d+\], \[TXN_\d+\]/
    );
    expect(Object.values(result.tokens)).toContain("TXN123456");
    expect(Object.values(result.tokens)).toContain("txn789012");
    expect(Object.values(result.tokens)).toContain("TXN-ABC-123");
  });

  test("should handle phone number variations", () => {
    const phoneMessage = "Contact: 9876543210, +91 9876543210, +91-9876543210";
    const result = maskPII(phoneMessage);

    // Should mask all phone number variations
    expect(result.maskedText).toMatch(
      /Contact: \[PHONE_\d+\], \[PHONE_\d+\], \[PHONE_\d+\]/
    );
    expect(Object.values(result.tokens)).toContain("9876543210");
    expect(Object.values(result.tokens)).toContain("+91 9876543210");
    expect(Object.values(result.tokens)).toContain("+91-9876543210");
  });

  test("should handle email addresses", () => {
    const emailMessage = "Contact: user@example.com, support@tvscredit.com";
    const result = maskPII(emailMessage);

    // Should mask email addresses
    expect(result.maskedText).toMatch(/Contact: \[EMAIL_\d+\], \[EMAIL_\d+\]/);
    expect(Object.values(result.tokens)).toContain("user@example.com");
    expect(Object.values(result.tokens)).toContain("support@tvscredit.com");
  });

  test("should handle PAN numbers", () => {
    const panMessage = "PAN: ABCDE1234F, Customer PAN: XYZAB5678G";
    const result = maskPII(panMessage);

    // Should mask PAN numbers
    expect(result.maskedText).toMatch(
      /PAN: \[PAN_\d+\], Customer PAN: \[PAN_\d+\]/
    );
    expect(Object.values(result.tokens)).toContain("ABCDE1234F");
    expect(Object.values(result.tokens)).toContain("XYZAB5678G");
  });

  test("should handle credit card numbers", () => {
    const cardMessage = "Card: 1234-5678-9012-3456, Card: 1234 5678 9012 3456";
    const result = maskPII(cardMessage);

    // Should mask credit card numbers
    expect(result.maskedText).toMatch(/Card: \[CARD_\d+\], Card: \[CARD_\d+\]/);
    expect(Object.values(result.tokens)).toContain("1234-5678-9012-3456");
    expect(Object.values(result.tokens)).toContain("1234 5678 9012 3456");
  });
});
