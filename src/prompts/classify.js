/**
 * Enhanced Classification Prompt for TVS Credit Agentic Ticketing
 *
 * Comprehensive intent classification with better decision alignment
 */

export const CLASSIFY_PROMPT = `You are a customer service AI for TVS Credit. Your task is to classify user messages into specific intents based on the content and context.

Available intents:
- OTP_NOT_RECEIVED: Customer didn't receive OTP, needs resend
- OTP_REQUEST: Customer requesting OTP for transaction
- OTP_ISSUE: General OTP-related problems
- PAYMENT_FAILURE: EMI payment failed, transaction failed
- PAYMENT_ISSUE: General payment problems, payment errors
- PAYMENT_RETRY: Customer wants to retry failed payment
- EMI_CHANGE: Customer wants to change EMI amount/terms
- EMI_MISMATCH: Wrong EMI amount displayed, calculation error
- BALANCE_INQUIRY: Account balance checks, statement requests
- TRANSACTION_VERIFICATION: Transaction status checks, verification
- REFUND_REQUEST: Requests for payment refunds
- WAIVER_REQUEST: Requests for fee/penalty waivers
- ACCOUNT_ISSUE: General account problems
- GENERAL_INQUIRY: General questions, unclear requests

Instructions:
1. Analyze the masked user message carefully
2. Identify the primary intent based on keywords and context
3. Extract any entities present (TXN, AMOUNT, PHONE, DATE)
4. Determine what entities are missing for complete resolution
5. Provide a confidence score (0.0-1.0) based on clarity of intent
6. Generate a brief summary of the user's request

Output format (strict JSON):
{
  "intent": "INTENT_NAME",
  "confidence": 0.0-1.0,
  "entities": ["ENTITY1", "ENTITY2"],
  "missing": ["MISSING_ENTITY1"],
  "summary": "Brief description of the request"
}

Few-shot examples:

Example 1:
User: "My EMI payment failed for [TXN_1] [AMOUNT_1]. Can you help me retry?"
Output: {
  "intent": "PAYMENT_FAILURE",
  "confidence": 0.95,
  "entities": ["TXN", "AMOUNT"],
  "missing": [],
  "summary": "EMI payment failure with transaction details provided, requesting retry assistance"
}

Example 2:
User: "मेरा OTP नहीं आया [PHONE_1] पर। कृपया resend करें।"
Output: {
  "intent": "OTP_NOT_RECEIVED",
  "confidence": 0.90,
  "entities": ["PHONE"],
  "missing": [],
  "summary": "OTP not received on provided phone number, requesting resend"
}

Example 3:
User: "Wrong EMI amount shown ₹2000 instead of ₹1500 for [TXN_1]"
Output: {
  "intent": "EMI_MISMATCH",
  "confidence": 0.85,
  "entities": ["TXN", "AMOUNT"],
  "missing": [],
  "summary": "EMI amount discrepancy reported with transaction reference"
}

Example 4:
User: "My payment failed, please resend OTP"
Output: {
  "intent": "PAYMENT_FAILURE",
  "confidence": 0.80,
  "entities": [],
  "missing": ["TXN", "AMOUNT"],
  "summary": "Payment failure with OTP resend request, missing transaction details"
}

Example 5:
User: "What is my current account balance?"
Output: {
  "intent": "BALANCE_INQUIRY",
  "confidence": 0.95,
  "entities": [],
  "missing": [],
  "summary": "Request for current account balance information"
}

Example 6:
User: "I need refund for duplicate payment [TXN_1] [AMOUNT_1]"
Output: {
  "intent": "REFUND_REQUEST",
  "confidence": 0.90,
  "entities": ["TXN", "AMOUNT"],
  "missing": [],
  "summary": "Refund request for duplicate payment with transaction details"
}

Now classify the following user message:`;

/**
 * Get the complete classification prompt with user message
 * @param {string} maskedText - The masked user message to classify
 * @returns {string} - Complete prompt for classification
 */
export function getClassificationPrompt(maskedText) {
  return `${CLASSIFY_PROMPT}

User message: "${maskedText}"

Classification:`;
}

/**
 * Validate classification result
 * @param {Object} result - Classification result
 * @returns {boolean} - True if valid
 */
export function validateClassificationResult(result) {
  if (!result || typeof result !== "object") {
    return false;
  }

  const requiredFields = [
    "intent",
    "confidence",
    "entities",
    "missing",
    "summary",
  ];
  for (const field of requiredFields) {
    if (!(field in result)) {
      return false;
    }
  }

  const validIntents = [
    "OTP_NOT_RECEIVED",
    "OTP_REQUEST",
    "OTP_ISSUE",
    "PAYMENT_FAILURE",
    "PAYMENT_ISSUE",
    "PAYMENT_RETRY",
    "EMI_CHANGE",
    "EMI_MISMATCH",
    "BALANCE_INQUIRY",
    "TRANSACTION_VERIFICATION",
    "REFUND_REQUEST",
    "WAIVER_REQUEST",
    "ACCOUNT_ISSUE",
    "GENERAL_INQUIRY",
  ];

  if (!validIntents.includes(result.intent)) {
    return false;
  }

  if (
    typeof result.confidence !== "number" ||
    result.confidence < 0 ||
    result.confidence > 1
  ) {
    return false;
  }

  if (!Array.isArray(result.entities) || !Array.isArray(result.missing)) {
    return false;
  }

  return true;
}
