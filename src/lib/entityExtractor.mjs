/**
 * Enhanced Entity Extractor for TVS Credit Demo
 *
 * Provides deterministic entity extraction with language-aware hints
 * and database validation capabilities.
 */

import mongoClient from "./mongoClient.js";

/**
 * Extract entities from masked text using deterministic regex patterns
 * @param {string} maskedText - Text with PII already masked
 * @returns {Object} - Extracted entities and missing entities
 */
export function extractEntities(maskedText) {
  const entities = {
    txn: null,
    amount: null,
    phone: null,
    date: null,
  };

  const missing = [];

  // TXN Pattern - matches [TXN_1] or TXN followed by alphanumeric
  const txnPattern = /\[TXN_\d+\]|TXN[A-Z0-9]+/gi;
  const txnMatch = maskedText.match(txnPattern);
  if (txnMatch) {
    entities.txn = txnMatch[0];
  } else {
    missing.push("TXN");
  }

  // Amount Pattern - matches [AMOUNT_1] or currency patterns
  const amountPattern =
    /\[AMOUNT_\d+\]|₹\s*[\d,]+|Rs\.?\s*[\d,]+|INR\s*[\d,]+|\d+\.?\d*\s*(?:rupees?|rs)/gi;
  const amountMatch = maskedText.match(amountPattern);
  if (amountMatch) {
    entities.amount = amountMatch[0];
  } else {
    missing.push("AMOUNT");
  }

  // Phone Pattern - matches [PHONE_1] or phone number patterns
  const phonePattern = /\[PHONE_\d+\]|\+91[\d\s-]{10,12}|9\d{9}/g;
  const phoneMatch = maskedText.match(phonePattern);
  if (phoneMatch) {
    entities.phone = phoneMatch[0];
  } else {
    missing.push("PHONE");
  }

  // Date Pattern - matches [DATE_1] or date patterns
  const datePattern =
    /\[DATE_\d+\]|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2}/g;
  const dateMatch = maskedText.match(datePattern);
  if (dateMatch) {
    entities.date = dateMatch[0];
  }

  return {
    entities,
    missing,
    raw: maskedText,
  };
}

/**
 * Validate entities against database
 * @param {Object} entities - Extracted entities
 * @param {string} userId - User ID for validation
 * @returns {Object} - Validation result
 */
export async function validateEntitiesWithDb(entities, userId) {
  try {
    const validation = {
      valid: false,
      details: {},
    };

    // Validate transaction if present
    if (entities.txn) {
      const txnResult = await queryTransaction(entities.txn);
      if (txnResult) {
        validation.details.gateway_status = txnResult.gateway_status;
        validation.details.ledger_posted = txnResult.ledger_posted;
        validation.details.amount = txnResult.amount;
        validation.valid = true;
      }
    }

    // Validate phone if present and no transaction found
    if (!validation.valid && entities.phone) {
      const userResult = await queryUserByPhone(entities.phone);
      if (userResult) {
        validation.details.user_found = true;
        validation.details.user_id = userResult.user_id;
        validation.valid = true;
      }
    }

    // Fallback to user ID if provided
    if (!validation.valid && userId) {
      const userResult = await queryUserById(userId);
      if (userResult) {
        validation.details.user_found = true;
        validation.details.user_id = userResult.user_id;
        validation.valid = true;
      }
    }

    return validation;
  } catch (error) {
    console.error("Error validating entities:", error);
    return {
      valid: false,
      details: { error: error.message },
    };
  }
}

/**
 * Query transaction from database
 * @param {string} txn - Transaction ID
 * @returns {Object|null} - Transaction data or null
 */
async function queryTransaction(txn) {
  try {
    const db = mongoClient.db;
    const collection = db.collection("transactions");
    return await collection.findOne({ txn: txn });
  } catch (error) {
    console.error("Error querying transaction:", error);
    return null;
  }
}

/**
 * Query user by phone number
 * @param {string} phone - Phone number
 * @returns {Object|null} - User data or null
 */
async function queryUserByPhone(phone) {
  try {
    const db = mongoClient.db;
    const collection = db.collection("users");
    return await collection.findOne({ phone: phone });
  } catch (error) {
    console.error("Error querying user by phone:", error);
    return null;
  }
}

/**
 * Query user by ID
 * @param {string} userId - User ID
 * @returns {Object|null} - User data or null
 */
async function queryUserById(userId) {
  try {
    const db = mongoClient.db;
    const collection = db.collection("users");
    return await collection.findOne({ user_id: userId });
  } catch (error) {
    console.error("Error querying user by ID:", error);
    return null;
  }
}

/**
 * Get required entities for a given intent
 * @param {string} intent - Intent type
 * @returns {Array} - Required entity types
 */
export function getRequiredEntities(intent) {
  const requirements = {
    EMI_RECONCILE: ["TXN", "AMOUNT"],
    OTP_NOT_RECEIVED: ["PHONE"],
    WAIVER_REQUEST: ["TXN", "AMOUNT"],
    EMI_CHANGE: ["TXN", "AMOUNT"],
    BALANCE_INQUIRY: [],
    PAYMENT_ISSUE: ["TXN", "AMOUNT"],
  };

  return requirements[intent] || [];
}

/**
 * Check if all required entities are present
 * @param {Object} entities - Extracted entities
 * @param {Array} required - Required entity types
 * @returns {boolean} - True if all required entities present
 */
export function hasRequiredEntities(entities, required) {
  for (const req of required) {
    const key = req.toLowerCase();
    if (!entities[key]) {
      return false;
    }
  }
  return true;
}

export default {
  extractEntities,
  validateEntitiesWithDb,
  getRequiredEntities,
  hasRequiredEntities,
};
