/**
 * Entity Extractor for TVS Credit Agentic Ticketing
 *
 * Extracts deterministic entities from masked text to improve classification accuracy.
 * Recognizes TXN, AMOUNT, and PHONE entities using regex patterns and keyword matching.
 */

/**
 * Extract entities from masked text
 * @param {string} maskedText - Text with PII masked (e.g., "My EMI failed [TXN_1] [AMOUNT_1]")
 * @returns {Object} - { entities: string[], missing: string[] }
 */
export function extractEntities(maskedText) {
  if (!maskedText || typeof maskedText !== "string") {
    return { entities: [], missing: ["TXN", "AMOUNT", "PHONE"] };
  }

  const entities = [];
  const text = maskedText.toLowerCase();

  // TXN Entity Detection
  // Look for [TXN_x] patterns or tokens starting with TXN
  if (
    /\[TXN_\d+\]/i.test(maskedText) ||
    /\bTXN[A-Z0-9-]+\b/i.test(maskedText)
  ) {
    entities.push("TXN");
  }

  // AMOUNT Entity Detection
  // Look for [AMOUNT_x] patterns or amount keywords followed by numbers/currency
  if (
    /\[AMOUNT_\d+\]/i.test(maskedText) ||
    /\b(amount|₹|rs\.?|rupees?|inr)\s*[0-9,]+/i.test(maskedText) ||
    /\b[0-9,]+\s*(₹|rs\.?|rupees?|inr)/i.test(maskedText) ||
    /₹[0-9,]+/i.test(maskedText)
  ) {
    entities.push("AMOUNT");
  }

  // PHONE Entity Detection
  // Look for [PHONE_x] patterns or phone-related keywords
  if (
    /\[PHONE_\d+\]/i.test(maskedText) ||
    /\b(phone|mobile|number|otp)\s*[0-9+\s-]+/i.test(maskedText) ||
    /\b[0-9+\s-]{10,}\b/.test(maskedText)
  ) {
    entities.push("PHONE");
  }

  // Determine missing entities
  const allEntities = ["TXN", "AMOUNT", "PHONE"];
  const missing = allEntities.filter((entity) => !entities.includes(entity));

  return {
    entities,
    missing,
  };
}

/**
 * Check if specific entity is present in masked text
 * @param {string} maskedText - Text with PII masked
 * @param {string} entityType - Entity type to check (TXN, AMOUNT, PHONE)
 * @returns {boolean} - Whether entity is present
 */
export function hasEntity(maskedText, entityType) {
  const result = extractEntities(maskedText);
  return result.entities.includes(entityType.toUpperCase());
}

/**
 * Get entity count from masked text
 * @param {string} maskedText - Text with PII masked
 * @returns {number} - Number of entities found
 */
export function getEntityCount(maskedText) {
  const result = extractEntities(maskedText);
  return result.entities.length;
}

/**
 * Validate entity completeness for specific intent
 * @param {string} maskedText - Text with PII masked
 * @param {string} intent - Intent type (PAYMENT_ISSUE, OTP_ISSUE, etc.)
 * @returns {Object} - { complete: boolean, missing: string[] }
 */
export function validateEntityCompleteness(maskedText, intent) {
  const result = extractEntities(maskedText);

  // Define required entities for each intent
  const requiredEntities = {
    PAYMENT_ISSUE: ["TXN", "AMOUNT"],
    OTP_ISSUE: ["PHONE"],
    EMI_MISMATCH: ["TXN", "AMOUNT"],
    REFUND_REQUEST: ["TXN", "AMOUNT"],
    BALANCE_INQUIRY: [], // No specific entities required
    GENERAL_INQUIRY: [], // No specific entities required
  };

  const required = requiredEntities[intent] || [];
  const missing = required.filter(
    (entity) => !result.entities.includes(entity)
  );

  return {
    complete: missing.length === 0,
    missing,
    found: result.entities,
    required,
  };
}
