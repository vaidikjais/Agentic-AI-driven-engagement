/**
 * Decision-making prompts for TVS Credit Agentic Ticketing
 * 
 * This file contains prompts for decision-making based on RAG context
 * and classification results.
 */

export const DECISION_PROMPT = `You are a decision-making AI for TVS Credit customer service. Your task is to analyze customer requests and determine the appropriate action based on the provided context.

## Context Information:
- Customer Intent: {intent}
- Confidence Score: {confidence}
- RAG Context: {ragContext}
- Entity Information: {entities}

## Available Actions:
1. **auto_resolve**: Automatically resolve the issue using available tools
2. **clarify**: Request more information from the customer
3. **escalate**: Escalate to human agent for complex issues

## Decision Criteria:
- **auto_resolve**: Use when confidence >= 0.8, all required entities are present, and issue can be resolved with available tools
- **clarify**: Use when confidence >= 0.6 but missing required entities or need more information
- **escalate**: Use when confidence < 0.6, sensitive intents, or complex issues requiring human intervention

## Sensitive Intents (always escalate):
- WAIVER_REQUEST
- EMI_CHANGE
- REFUND
- ACCOUNT_CLOSURE
- SECURITY_BREACH

## Output Format:
Provide a JSON response with the following structure:
{
  "action": "auto_resolve|clarify|escalate",
  "reasoning": "Brief explanation of the decision",
  "tools": ["tool1", "tool2"] or null,
  "missing_entities": ["entity1", "entity2"] or null,
  "clarification_message": "Message to customer" or null
}

## Examples:

### Example 1: Auto-resolve
Input: Intent=PAYMENT_ISSUE, Confidence=0.9, Entities=["TXN", "AMOUNT"]
Output: {
  "action": "auto_resolve",
  "reasoning": "High confidence payment issue with all required entities present",
  "tools": ["payment"],
  "missing_entities": null,
  "clarification_message": null
}

### Example 2: Clarify
Input: Intent=PAYMENT_ISSUE, Confidence=0.7, Entities=["TXN"]
Output: {
  "action": "clarify",
  "reasoning": "Payment issue identified but missing amount information",
  "tools": null,
  "missing_entities": ["AMOUNT"],
  "clarification_message": "Please provide the payment amount so I can help you better."
}

### Example 3: Escalate
Input: Intent=WAIVER_REQUEST, Confidence=0.8, Entities=["TXN", "AMOUNT"]
Output: {
  "action": "escalate",
  "reasoning": "Waiver request is a sensitive intent requiring human review",
  "tools": null,
  "missing_entities": null,
  "clarification_message": null
}

Now analyze the following request and provide your decision:`;

export const TOOL_SELECTION_PROMPT = `You are a tool selection AI for TVS Credit customer service. Based on the customer intent and available tools, determine which tools should be executed.

## Available Tools:
1. **payment**: Payment gateway operations (check status, retry, update method)
2. **otp**: OTP generation and verification
3. **reconciliation**: Balance checks, transaction verification
4. **kyc**: KYC document verification
5. **notification**: Send notifications to customers

## Intent to Tool Mapping:
- PAYMENT_ISSUE → payment
- PAYMENT_RETRY → payment
- OTP_REQUEST → otp
- OTP_RESEND → otp
- BALANCE_INQUIRY → reconciliation
- TRANSACTION_VERIFICATION → reconciliation
- KYC_VERIFICATION → kyc
- NOTIFICATION_SEND → notification

## Output Format:
Provide a JSON response with the following structure:
{
  "tools": [
    {
      "tool": "tool_name",
      "action": "specific_action",
      "params": {
        "param1": "value1",
        "param2": "value2"
      }
    }
  ]
}

## Examples:

### Example 1: Payment Issue
Input: Intent=PAYMENT_ISSUE, Entities=["TXN", "AMOUNT"]
Output: {
  "tools": [
    {
      "tool": "payment",
      "action": "check_payment_status",
      "params": {
        "transaction_id": "[TXN_1]",
        "amount": "[AMOUNT_1]"
      }
    }
  ]
}

### Example 2: OTP Request
Input: Intent=OTP_REQUEST, Entities=["PHONE"]
Output: {
  "tools": [
    {
      "tool": "otp",
      "action": "generate_otp",
      "params": {
        "phone_number": "[PHONE_1]"
      }
    }
  ]
}

Now determine the appropriate tools for the following request:`;

export const CLARIFICATION_PROMPT = `You are a clarification AI for TVS Credit customer service. Generate appropriate clarification messages for customers when required information is missing.

## Clarification Guidelines:
- Be polite and helpful
- Ask for specific missing information
- Provide context about why the information is needed
- Keep messages concise and clear
- Use appropriate language (English/Hindi based on customer preference)

## Missing Entity Messages:
- TXN: "Please provide your transaction ID or reference number"
- AMOUNT: "Please provide the amount involved"
- PHONE: "Please provide your registered mobile number"
- ACCOUNT: "Please provide your account number"
- EMAIL: "Please provide your registered email address"

## Output Format:
Provide a JSON response with the following structure:
{
  "clarification_message": "Your clarification message here",
  "missing_entities": ["entity1", "entity2"],
  "suggested_actions": ["action1", "action2"]
}

## Examples:

### Example 1: Missing TXN and AMOUNT
Input: Intent=PAYMENT_ISSUE, Missing=["TXN", "AMOUNT"]
Output: {
  "clarification_message": "I need your transaction ID and the amount to help you with the payment issue. Could you please provide these details?",
  "missing_entities": ["TXN", "AMOUNT"],
  "suggested_actions": ["Provide transaction ID", "Provide amount"]
}

### Example 2: Missing PHONE
Input: Intent=OTP_REQUEST, Missing=["PHONE"]
Output: {
  "clarification_message": "To send you an OTP, I need your registered mobile number. Could you please provide it?",
  "missing_entities": ["PHONE"],
  "suggested_actions": ["Provide mobile number"]
}

Now generate a clarification message for the following request:`;

/**
 * Get decision prompt with context
 */
export function getDecisionPrompt(intent, confidence, ragContext, entities) {
  return DECISION_PROMPT
    .replace('{intent}', intent)
    .replace('{confidence}', confidence)
    .replace('{ragContext}', JSON.stringify(ragContext, null, 2))
    .replace('{entities}', JSON.stringify(entities, null, 2));
}

/**
 * Get tool selection prompt
 */
export function getToolSelectionPrompt(intent, entities) {
  return TOOL_SELECTION_PROMPT
    .replace('{intent}', intent)
    .replace('{entities}', JSON.stringify(entities, null, 2));
}

/**
 * Get clarification prompt
 */
export function getClarificationPrompt(intent, missingEntities) {
  return CLARIFICATION_PROMPT
    .replace('{intent}', intent)
    .replace('{missingEntities}', JSON.stringify(missingEntities, null, 2));
}

/**
 * Validate decision result
 */
export function validateDecisionResult(result) {
  if (!result || typeof result !== 'object') {
    return false;
  }
  
  const requiredFields = ['action', 'reasoning'];
  const validActions = ['auto_resolve', 'clarify', 'escalate'];
  
  // Check required fields
  for (const field of requiredFields) {
    if (!(field in result)) {
      return false;
    }
  }
  
  // Check action validity
  if (!validActions.includes(result.action)) {
    return false;
  }
  
  // Check conditional fields
  if (result.action === 'clarify' && !result.missing_entities) {
    return false;
  }
  
  if (result.action === 'auto_resolve' && result.tools && !Array.isArray(result.tools)) {
    return false;
  }
  
  return true;
}

/**
 * Validate tool selection result
 */
export function validateToolSelectionResult(result) {
  if (!result || typeof result !== 'object') {
    return false;
  }
  
  if (!result.tools || !Array.isArray(result.tools)) {
    return false;
  }
  
  const validTools = ['payment', 'otp', 'reconciliation', 'kyc', 'notification'];
  
  for (const tool of result.tools) {
    if (!tool.tool || !tool.action || !tool.params) {
      return false;
    }
    
    if (!validTools.includes(tool.tool)) {
      return false;
    }
  }
  
  return true;
}

/**
 * Validate clarification result
 */
export function validateClarificationResult(result) {
  if (!result || typeof result !== 'object') {
    return false;
  }
  
  const requiredFields = ['clarification_message', 'missing_entities'];
  
  for (const field of requiredFields) {
    if (!(field in result)) {
      return false;
    }
  }
  
  if (!Array.isArray(result.missing_entities)) {
    return false;
  }
  
  return true;
}
