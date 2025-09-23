/**
 * Intent Configuration for TVS Credit Agentic Ticketing
 *
 * Defines required entities for each intent to enable clarification flow
 */

/**
 * Required entities for each intent
 * Key: intent name
 * Value: array of required PII entity types
 */
const REQUIRED_ENTITIES = {
  // Payment related intents
  PAYMENT_ISSUE: ["TXN", "AMOUNT"],
  PAYMENT_RETRY: ["TXN", "AMOUNT"],
  PAYMENT_INQUIRY: ["TXN"],
  EMI_FAILURE: ["TXN", "AMOUNT"],

  // OTP related intents
  OTP_ISSUE: ["PHONE"],
  OTP_REQUEST: ["PHONE"],
  OTP_RESEND: ["PHONE"],
  RESEND_OTP: ["PHONE"],

  // Refund related intents
  REFUND: ["TXN", "AMOUNT"],
  REFUND_INQUIRY: ["TXN"],

  // Waiver related intents
  WAIVER_REQUEST: ["TXN", "AMOUNT"],
  WAIVER_INQUIRY: ["TXN"],

  // Balance and account related intents
  BALANCE_INQUIRY: [], // No specific PII required
  ACCOUNT_INQUIRY: [], // No specific PII required

  // Transaction verification
  TRANSACTION_VERIFICATION: ["TXN"],
  TRANSACTION_INQUIRY: ["TXN"],

  // EMI related intents
  EMI_INQUIRY: [], // No specific PII required
  EMI_MODIFICATION: ["TXN", "AMOUNT"],

  // General intents that don't require specific PII
  GENERAL_INQUIRY: [],
  COMPLAINT: [],
  FEEDBACK: [],

  // Default fallback
  UNKNOWN: [],
};

/**
 * Entity type descriptions for user-friendly clarification messages
 */
const ENTITY_DESCRIPTIONS = {
  TXN: "transaction ID",
  AMOUNT: "amount",
  PHONE: "phone number",
  EMAIL: "email address",
  PAN: "PAN number",
  ACCOUNT: "account number",
  CARD: "card number",
};

/**
 * Get required entities for an intent
 * @param {string} intent - Intent name
 * @returns {Array} Array of required entity types
 */
function getRequiredEntities(intent) {
  return REQUIRED_ENTITIES[intent] || REQUIRED_ENTITIES.UNKNOWN;
}

/**
 * Get user-friendly description for an entity type
 * @param {string} entityType - Entity type (TXN, AMOUNT, etc.)
 * @returns {string} User-friendly description
 */
function getEntityDescription(entityType) {
  return ENTITY_DESCRIPTIONS[entityType] || entityType.toLowerCase();
}

/**
 * Check if an intent requires specific entities
 * @param {string} intent - Intent name
 * @returns {boolean} True if intent requires entities
 */
function requiresEntities(intent) {
  const required = getRequiredEntities(intent);
  return required.length > 0;
}

/**
 * Generate clarification message for missing entities
 * @param {Array} missingEntities - Array of missing entity types
 * @returns {string} User-friendly clarification message
 */
function generateClarificationMessage(missingEntities) {
  if (missingEntities.length === 0) {
    return "I need more information to help you better.";
  }

  if (missingEntities.length === 1) {
    const entity = getEntityDescription(missingEntities[0]);
    return `Please provide your ${entity} so I can help you better.`;
  }

  if (missingEntities.length === 2) {
    const entities = missingEntities.map(getEntityDescription);
    return `Please provide your ${entities[0]} and ${entities[1]} so I can help you better.`;
  }

  // For 3 or more entities, use a list format
  const entities = missingEntities.map(getEntityDescription);
  const lastEntity = entities.pop();
  const entityList = entities.join(", ");
  return `Please provide your ${entityList}, and ${lastEntity} so I can help you better.`;
}

/**
 * Check if extracted entities contain all required entities for an intent
 * @param {string} intent - Intent name
 * @param {Object} extractedTokens - Tokens extracted from PII masking
 * @returns {Object} - { hasAllRequired: boolean, missingEntities: Array }
 */
function checkEntityCompleteness(intent, extractedTokens) {
  const requiredEntities = getRequiredEntities(intent);

  if (requiredEntities.length === 0) {
    return { hasAllRequired: true, missingEntities: [] };
  }

  const extractedEntityTypes = Object.keys(extractedTokens)
    .map((token) => {
      // Extract entity type from token key like [TXN_1] -> TXN
      const match = token.match(/\[([A-Z]+)_\d+\]/);
      return match ? match[1] : null;
    })
    .filter(Boolean);

  const missingEntities = requiredEntities.filter(
    (required) => !extractedEntityTypes.includes(required)
  );

  return {
    hasAllRequired: missingEntities.length === 0,
    missingEntities,
  };
}

export {
  REQUIRED_ENTITIES,
  ENTITY_DESCRIPTIONS,
  getRequiredEntities,
  getEntityDescription,
  requiresEntities,
  generateClarificationMessage,
  checkEntityCompleteness,
};
