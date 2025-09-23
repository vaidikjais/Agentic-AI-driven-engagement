/**
 * Enhanced Decision Maker with Better Question Handling
 *
 * This version asks questions when information is missing instead of
 * automatically taking data from the database.
 */

import { DEMO } from "../config/demoConfig.mjs";

/**
 * Analyze conversation context to understand what information was previously requested
 * @param {string} contextBlock - Conversation context with previous messages
 * @returns {Object} - Context analysis result
 */
export function analyzeConversationContext(contextBlock) {
  if (!contextBlock || typeof contextBlock !== "string") {
    return {
      hasPreviousQuestions: false,
      requestedInfo: [],
      isFollowUpResponse: false,
      previousIntent: null,
    };
  }

  const context = contextBlock.toLowerCase();

  // Check if this is a follow-up response to previous questions
  const isFollowUpResponse =
    context.includes("assistant:") &&
    (context.includes("transaction id") ||
      context.includes("amount") ||
      context.includes("phone number") ||
      context.includes("phone") ||
      context.includes("txn") ||
      context.includes("transaction details") ||
      context.includes("mobile number") ||
      context.includes("registered mobile"));

  // Extract what information was previously requested
  const requestedInfo = [];
  if (
    context.includes("transaction id") ||
    context.includes("txn") ||
    context.includes("transaction details")
  ) {
    requestedInfo.push("transaction_id");
  }
  if (
    context.includes("amount") ||
    context.includes("₹") ||
    context.includes("rupees")
  ) {
    requestedInfo.push("amount");
  }
  // Only add phone if it's specifically requested, not just mentioned in examples
  if (
    (context.includes("phone number") ||
      context.includes("phone") ||
      context.includes("mobile number") ||
      context.includes("registered mobile number") ||
      context.includes("registered mobile") ||
      context.includes("mobile")) &&
    !context.includes("example:") &&
    !context.includes("for example:")
  ) {
    requestedInfo.push("phone");
  }

  // Try to detect previous intent from context (order matters; detect specific EMI change first)
  let previousIntent = null;
  if (
    context.includes("change emi") ||
    context.includes("emi change") ||
    context.includes("reduce emi") ||
    context.includes("increase emi") ||
    context.includes("emi amount change") ||
    context.includes("waiver")
  ) {
    previousIntent = "EMI_CHANGE";
  } else if (context.includes("payment") || context.includes("emi")) {
    // Generic EMI/payment mention defaults to PAYMENT_ISSUE
    previousIntent = "PAYMENT_ISSUE";
  } else if (
    context.includes("otp") ||
    context.includes("OTP") ||
    context.includes("didn't receive") ||
    context.includes("not receive")
  ) {
    previousIntent = "OTP_ISSUE";
  } else if (context.includes("balance")) {
    previousIntent = "BALANCE_INQUIRY";
  }

  return {
    hasPreviousQuestions: isFollowUpResponse,
    requestedInfo,
    isFollowUpResponse,
    previousIntent,
  };
}

/**
 * Handle follow-up responses when user provides previously requested information
 * @param {Object} params - Follow-up response parameters
 * @returns {Object} - Decision result
 */
function handleFollowUpResponse({
  intent,
  confidence,
  entities,
  validation,
  contextAnalysis,
  customerName,
  mappedUser,
}) {
  const { previousIntent, requestedInfo } = contextAnalysis;

  // If user provided transaction ID and amount for payment issue
  if (previousIntent === "PAYMENT_ISSUE" && entities.txn && entities.amount) {
    return {
      action: "auto_resolve",
      tool: "retryPayment",
      confidence: Math.max(confidence, 0.9),
      explanation:
        "User provided transaction ID and amount - proceeding with payment retry",
      priority: "high",
      shouldCreateTicket: false,
      customerName,
    };
  }

  // If user provided transaction ID and amount as a follow-up, only trigger payment retry
  // when the previous context was a payment issue. For EMI change follow-ups, we should escalate.
  if (
    previousIntent !== "EMI_CHANGE" &&
    entities.txn &&
    entities.amount &&
    requestedInfo.includes("transaction_id") &&
    requestedInfo.includes("amount")
  ) {
    return {
      action: "auto_resolve",
      tool: "retryPayment",
      confidence: Math.max(confidence, 0.9),
      explanation:
        "User provided transaction ID and amount - proceeding with payment retry",
      priority: "high",
      shouldCreateTicket: false,
      customerName,
    };
  }

  // For EMI change follow-ups, escalate to human regardless of extra details user shares
  if (previousIntent === "EMI_CHANGE") {
    return {
      action: "needs_human",
      tool: null,
      confidence: Math.max(confidence, 0.9),
      explanation:
        "EMI change request identified in prior turn - escalating to human agent",
      priority: "high",
      shouldCreateTicket: true,
      customerName,
    };
  }

  // If user provided phone number for OTP issue
  if (previousIntent === "OTP_ISSUE" && entities.phone) {
    return {
      action: "auto_resolve",
      tool: "resendOTP",
      confidence: Math.max(confidence, 0.9),
      explanation: "User provided phone number - proceeding with OTP resend",
      priority: "medium",
      shouldCreateTicket: false,
      customerName,
    };
  }

  // If user provided transaction ID for transaction verification
  if (previousIntent === "TRANSACTION_VERIFICATION" && entities.txn) {
    return {
      action: "auto_resolve",
      tool: "verifyTransaction",
      confidence: Math.max(confidence, 0.9),
      explanation:
        "User provided transaction ID - proceeding with verification",
      priority: "medium",
      shouldCreateTicket: false,
      customerName,
    };
  }

  // If user provided phone number for balance inquiry
  if (previousIntent === "BALANCE_INQUIRY" && entities.phone) {
    return {
      action: "auto_resolve",
      tool: "checkBalance",
      confidence: Math.max(confidence, 0.9),
      explanation: "User provided phone number - proceeding with balance check",
      priority: "low",
      shouldCreateTicket: false,
      customerName,
    };
  }

  // If we still don't have all required information, ask for the missing pieces
  const missingInfo = [];
  if (requestedInfo.includes("transaction_id") && !entities.txn) {
    missingInfo.push("transaction_id");
  }
  if (requestedInfo.includes("amount") && !entities.amount) {
    missingInfo.push("amount");
  }
  if (requestedInfo.includes("phone") && !entities.phone) {
    missingInfo.push("phone");
  }

  if (missingInfo.length > 0) {
    return {
      action: "clarify",
      tool: null,
      confidence: Math.max(confidence, 0.8),
      explanation: `Still missing required information: ${missingInfo.join(
        ", "
      )}`,
      priority: "medium",
      shouldCreateTicket: false,
      missingInfo: missingInfo.join(","),
      customerName,
    };
  }

  // If we have all the information but it's a sensitive request, escalate
  if (
    previousIntent === "EMI_CHANGE" ||
    previousIntent === "REFUND_REQUEST" ||
    previousIntent === "WAIVER_REQUEST"
  ) {
    return {
      action: "needs_human",
      tool: null,
      confidence: Math.max(confidence, 0.9),
      explanation:
        "Sensitive request with all required information - escalating to human agent",
      priority: "high",
      shouldCreateTicket: true,
      customerName,
    };
  }

  // Default fallback - proceed with auto-resolve if we have the information
  return {
    action: "auto_resolve",
    tool: "generalSupport",
    confidence: Math.max(confidence, 0.8),
    explanation:
      "User provided requested information - proceeding with resolution",
    priority: "medium",
    shouldCreateTicket: false,
    customerName,
  };
}

/**
 * Make decision based on intent, confidence, entities, validation, RAG docs, and conversation context
 * @param {Object} params - Decision parameters
 * @param {string} params.intent - Detected intent
 * @param {number} params.confidence - Confidence score
 * @param {Object} params.entities - Extracted entities
 * @param {Object} params.validation - Entity validation result
 * @param {Array} params.ragDocs - RAG retrieved documents
 * @param {Object} params.mappedUser - Mapped user from database
 * @param {string} params.contextBlock - Conversation context with previous messages
 * @returns {Object} - Decision result
 */
export function decideAction({
  intent,
  confidence,
  entities,
  validation,
  ragDocs,
  mappedUser = null,
  contextBlock = "",
}) {
  // Get customer name for personalization
  const customerName = mappedUser?.userDoc?.name || "Customer";

  // Analyze conversation context to understand previous interactions
  const contextAnalysis = analyzeConversationContext(contextBlock);

  // PRIORITY: If the current utterance is clearly an OTP intent,
  // handle OTP immediately regardless of prior context (e.g., prior EMI flow)
  if (
    intent === "OTP_NOT_RECEIVED" ||
    intent === "OTP_ISSUE" ||
    intent === "OTP_REQUEST"
  ) {
    // Check if we have phone number (either from entities or mapped user)
    const hasPhone = entities.phone || mappedUser?.userDoc?.phone;

    // Check phone validation if user provided a phone number
    if (
      entities.phone &&
      validation?.phoneValidation &&
      !validation.phoneValidation.valid
    ) {
      return {
        action: "clarify",
        tool: null,
        confidence: Math.max(confidence, 0.9),
        explanation:
          "Phone number provided does not match registered number - asking for correct number",
        priority: "medium",
        shouldCreateTicket: false,
        missingInfo: "correct_phone",
        phoneValidationError: true,
        customerName,
      };
    }

    if (hasPhone) {
      return {
        action: "auto_resolve",
        tool: "resendOTP",
        confidence: Math.max(confidence, 0.95),
        explanation:
          "OTP issue detected - resending OTP to customer's registered number",
        priority: "medium",
        shouldCreateTicket: true,
        customerName,
      };
    }

    return {
      action: "clarify",
      tool: null,
      confidence: Math.max(confidence, 0.8),
      explanation:
        "OTP resend requires phone number - asking customer to provide it",
      priority: "medium",
      shouldCreateTicket: false,
      missingInfo: "phone",
      customerName,
    };
  }

  // If this is a follow-up response to previous questions, use context-aware decision making
  if (contextAnalysis.isFollowUpResponse) {
    return handleFollowUpResponse({
      intent,
      confidence,
      entities,
      validation,
      contextAnalysis,
      customerName,
      mappedUser,
    });
  }

  // Special case: If user provided phone number and there's OTP context, treat as OTP follow-up
  if (
    entities.phone &&
    contextAnalysis.previousIntent === "OTP_ISSUE" &&
    !entities.txn &&
    !entities.amount
  ) {
    return {
      action: "auto_resolve",
      tool: "resendOTP",
      confidence: Math.max(confidence, 0.9),
      explanation:
        "User provided phone number in OTP context - proceeding with OTP resend",
      priority: "medium",
      shouldCreateTicket: false,
      customerName,
    };
  }

  // Handle all common intents with smart decision making

  // (OTP handling removed from here; now handled as a priority branch above)

  // Payment-related intents - Smart handling with questions
  if (
    intent === "PAYMENT_ISSUE" ||
    intent === "PAYMENT_FAILURE" ||
    intent === "PAYMENT_RETRY"
  ) {
    // Check if we have transaction ID and amount
    const hasTxn = entities.txn;
    const hasAmount = entities.amount;

    // Ask for transaction ID if missing
    if (!hasTxn) {
      return {
        action: "clarify",
        tool: null,
        confidence: Math.max(confidence, 0.8),
        explanation:
          "Payment issue requires transaction ID - asking customer to provide it",
        priority: "high",
        shouldCreateTicket: false,
        missingInfo: "transaction_id",
        customerName,
      };
    }

    // Ask for amount if missing
    if (!hasAmount) {
      return {
        action: "clarify",
        tool: null,
        confidence: Math.max(confidence, 0.8),
        explanation:
          "Payment issue requires amount - asking customer to provide it",
        priority: "high",
        shouldCreateTicket: false,
        missingInfo: "amount",
        customerName,
      };
    }

    // Check if OTP is mentioned in the request
    const hasOTPRequest = ragDocs.some(
      (doc) =>
        doc.content?.toLowerCase().includes("otp") ||
        doc.title?.toLowerCase().includes("otp")
    );

    if (hasOTPRequest || entities.phone) {
      return {
        action: "auto_resolve",
        tool: "resendOTP",
        confidence: Math.max(confidence, 0.85),
        explanation:
          "Payment issue with OTP request - can auto-resolve with OTP resend",
        priority: "high",
        shouldCreateTicket: true,
        customerName,
      };
    } else {
      return {
        action: "needs_human",
        tool: "triggerReconciliation",
        confidence: Math.max(confidence, 0.8),
        explanation: "Payment issue requires human review and reconciliation",
        priority: "high",
        shouldCreateTicket: true,
        customerName,
      };
    }
  }

  // EMI Change - Human intervention needed
  if (intent === "EMI_CHANGE" || intent === "EMI_MODIFICATION") {
    return {
      action: "needs_human",
      tool: null,
      confidence: Math.max(confidence, 0.9),
      explanation: "EMI change requires human review and approval",
      priority: "high",
      shouldCreateTicket: true,
      customerName,
    };
  }

  // Balance Inquiry - Auto-resolve if user is mapped
  if (intent === "BALANCE_INQUIRY" || intent === "BALANCE_CHECK") {
    if (mappedUser) {
      return {
        action: "auto_resolve",
        tool: "checkBalance",
        confidence: Math.max(confidence, 0.9),
        explanation:
          "Balance inquiry can be handled automatically for mapped user",
        priority: "low",
        shouldCreateTicket: false,
        customerName,
      };
    } else {
      return {
        action: "clarify",
        tool: null,
        confidence: Math.max(confidence, 0.8),
        explanation:
          "Balance inquiry requires user identification - asking for phone number",
        priority: "low",
        shouldCreateTicket: false,
        missingInfo: "phone",
        customerName,
      };
    }
  }

  // Transaction Verification - Ask for transaction ID if missing
  if (intent === "TRANSACTION_VERIFICATION" || intent === "TXN_STATUS") {
    const hasTxn = entities.txn;

    if (!hasTxn) {
      return {
        action: "clarify",
        tool: null,
        confidence: Math.max(confidence, 0.8),
        explanation:
          "Transaction verification requires transaction ID - asking customer to provide it",
        priority: "medium",
        shouldCreateTicket: false,
        missingInfo: "transaction_id",
        customerName,
      };
    }

    return {
      action: "auto_resolve",
      tool: "verifyTransaction",
      confidence: Math.max(confidence, 0.85),
      explanation:
        "Transaction verification can be handled automatically with transaction ID",
      priority: "medium",
      shouldCreateTicket: false,
      customerName,
    };
  }

  // Refund requests - Human intervention
  if (intent === "REFUND_REQUEST" || intent === "REFUND") {
    return {
      action: "needs_human",
      tool: null,
      confidence: Math.max(confidence, 0.9),
      explanation: "Refund requests require human review and approval",
      priority: "high",
      shouldCreateTicket: true,
      customerName,
    };
  }

  // Waiver requests - Human intervention
  if (intent === "WAIVER_REQUEST" || intent === "WAIVER") {
    return {
      action: "needs_human",
      tool: null,
      confidence: Math.max(confidence, 0.9),
      explanation: "Waiver requests require human review and approval",
      priority: "high",
      shouldCreateTicket: true,
      customerName,
    };
  }

  // EMI Change requests - Ask for required details
  if (intent === "EMI_CHANGE" || intent === "EMI_MODIFICATION") {
    return {
      action: "clarify",
      tool: null,
      confidence: Math.max(confidence, 0.9),
      explanation:
        "EMI change requires additional information - asking for required details",
      priority: "high",
      shouldCreateTicket: false,
      customerName,
      missingInfo: "emi_change_details",
      requiredDetails: {
        currentEMI: "Current EMI amount",
        newEMI: "Desired new EMI amount",
        reason: "Reason for change (financial hardship, income change, etc.)",
        documents:
          "Supporting documents (salary slip, bank statement, medical certificate)",
        customerID: "Customer ID and phone number",
      },
    };
  }

  // EMI Mismatch - Ask for transaction ID if missing
  if (intent === "EMI_MISMATCH" || intent === "AMOUNT_DISCREPANCY") {
    const hasTxn = entities.txn;

    if (!hasTxn) {
      return {
        action: "clarify",
        tool: null,
        confidence: Math.max(confidence, 0.8),
        explanation:
          "EMI mismatch requires transaction ID - asking customer to provide it",
        priority: "high",
        shouldCreateTicket: false,
        missingInfo: "transaction_id",
        customerName,
      };
    }

    return {
      action: "needs_human",
      tool: null,
      confidence: Math.max(confidence, 0.85),
      explanation:
        "EMI amount discrepancy requires human review with transaction ID",
      priority: "high",
      shouldCreateTicket: true,
      customerName,
    };
  }

  // General inquiries - Standard response about limited support
  if (intent === "GENERAL_INQUIRY" || intent === "GENERAL_QUESTION") {
    return {
      action: "clarify",
      tool: null,
      confidence: Math.max(confidence, 0.7),
      explanation:
        "General inquiry - provide standard response about limited support and direct to customer service",
      priority: "low",
      shouldCreateTicket: false,
      customerName,
      missingInfo: "specific_help",
      standardResponse:
        "We are working on expanding our support for this type of query. For now, please contact our customer service team at 1800-XXX-XXXX for assistance. We apologize for any inconvenience.",
    };
  }

  // Account-related issues - Human intervention
  if (intent === "ACCOUNT_ISSUE" || intent === "ACCOUNT_PROBLEM") {
    return {
      action: "needs_human",
      tool: null,
      confidence: Math.max(confidence, 0.8),
      explanation: "Account issues require human review",
      priority: "high",
      shouldCreateTicket: true,
      customerName,
    };
  }

  // Default case - Ask for clarification
  return {
    action: "clarify",
    tool: null,
    confidence: Math.max(confidence, 0.5),
    explanation:
      "Unable to determine specific intent - requesting clarification",
    priority: "low",
    shouldCreateTicket: false,
    customerName,
  };
}

/**
 * Generate clarification message for missing entities
 * @param {Array} missingEntities - Missing entity types
 * @param {string} language - User's preferred language
 * @param {string} customerName - Customer's actual name
 * @param {boolean} phoneValidationError - Whether phone validation failed
 * @returns {string} - Clarification message
 */
export function generateClarificationMessage(
  missingEntities,
  language = "en",
  customerName = "Customer",
  phoneValidationError = false
) {
  const messages = {
    en: {
      TXN: "transaction ID (like TXN123456)",
      AMOUNT: "amount (like ₹1500)",
      PHONE: "phone number (like 9876543210)",
      DATE: "date",
      transaction_id: "transaction ID (like TXN123456)",
      phone: "phone number (like 9876543210)",
    },
    hi: {
      TXN: "लेनदेन ID (जैसे TXN123456)",
      AMOUNT: "राशि (जैसे ₹1500)",
      PHONE: "फोन नंबर (जैसे 9876543210)",
      DATE: "तारीख",
      transaction_id: "लेनदेन ID (जैसे TXN123456)",
      phone: "फोन नंबर (जैसे 9876543210)",
    },
    ta: {
      TXN: "பரிவர்த்தனை ID (எ.கா TXN123456)",
      AMOUNT: "தொகை (எ.கா ₹1500)",
      PHONE: "தொலைபேசி எண் (எ.கா 9876543210)",
      DATE: "தேதி",
      transaction_id: "பரிவர்த்தனை ID (எ.கா TXN123456)",
      phone: "தொலைபேசி எண் (எ.கா 9876543210)",
    },
  };

  const langMessages = messages[language] || messages.en;

  // Handle special cases first
  if (missingEntities.includes("emi_change_details")) {
    const emiChangeTemplates = {
      en: `Dear ${customerName},

I understand you'd like to change your EMI amount. To process this request, I'll need some additional information:

1) Your current EMI amount
2) The new EMI amount you prefer  
3) Reason for the change (financial hardship, income change, etc.)
4) Supporting documents (salary slip, bank statement, or medical certificate if applicable)

Please provide these details so I can escalate your request to our credit team for review.

Best regards,
TVS Credit Customer Service`,
      hi: `प्रिय ${customerName},

मैं समझता हूं कि आप अपनी EMI राशि बदलना चाहते हैं। इस अनुरोध को संसाधित करने के लिए, मुझे कुछ अतिरिक्त जानकारी की आवश्यकता है:

1) आपकी वर्तमान EMI राशि
2) आपकी पसंदीदा नई EMI राशि
3) बदलाव का कारण (वित्तीय कठिनाई, आय में परिवर्तन, आदि)
4) सहायक दस्तावेज (वेतन पर्ची, बैंक स्टेटमेंट, या चिकित्सा प्रमाणपत्र यदि लागू हो)

कृपया ये विवरण प्रदान करें ताकि मैं आपके अनुरोध को हमारी क्रेडिट टीम के पास समीक्षा के लिए भेज सकूं।

सादर,
TVS Credit Customer Service`,
    };
    return emiChangeTemplates[language] || emiChangeTemplates.en;
  }

  if (missingEntities.includes("specific_help")) {
    const generalTemplates = {
      en: `Dear ${customerName},

We are working on expanding our support for this type of query. For now, please contact our customer service team at 1800-XXX-XXXX for assistance. We apologize for any inconvenience.

Best regards,
TVS Credit Customer Service`,
      hi: `प्रिय ${customerName},

हम इस प्रकार के प्रश्नों के लिए अपने समर्थन का विस्तार करने पर काम कर रहे हैं। अभी के लिए, कृपया सहायता के लिए हमारी ग्राहक सेवा टीम से 1800-XXX-XXXX पर संपर्क करें। किसी भी असुविधा के लिए हमें खेद है।

सादर,
TVS Credit Customer Service`,
    };
    return generalTemplates[language] || generalTemplates.en;
  }

  const missingText = missingEntities
    .map((entity) => langMessages[entity])
    .join(", ");

  // Handle phone validation error specifically
  if (phoneValidationError) {
    const phoneErrorTemplates = {
      en: `Dear ${customerName},

Thank you for providing your phone number. However, the phone number you provided does not match the one registered in our system.

Could you please provide the correct phone number that is registered with your TVS Credit account?

Once I have the correct phone number, I'll be able to assist you with your OTP request.

Best regards,
TVS Credit Customer Service`,
      hi: `प्रिय ${customerName},

आपका फोन नंबर प्रदान करने के लिए धन्यवाद। हालांकि, आपके द्वारा प्रदान किया गया फोन नंबर हमारे सिस्टम में पंजीकृत नंबर से मेल नहीं खाता।

कृपया अपने TVS Credit खाते में पंजीकृत सही फोन नंबर प्रदान करें?

एक बार जब मेरे पास सही फोन नंबर होगा, तो मैं आपके OTP अनुरोध में आपकी सहायता कर सकूंगा।

सादर,
TVS Credit Customer Service`,
      ta: `அன்புள்ள ${customerName},

உங்கள் தொலைபேசி எண்ணை வழங்கியதற்கு நன்றி. இருப்பினும், நீங்கள் வழங்கிய தொலைபேசி எண் எங்கள் கணினியில் பதிவுசெய்யப்பட்ட எண்ணுடன் பொருந்தவில்லை.

தயவுசெய்து உங்கள் TVS Credit கணக்கில் பதிவுசெய்யப்பட்ட சரியான தொலைபேசி எண்ணை வழங்கவும்?

என்னிடம் சரியான தொலைபேசி எண் இருக்கும்போது, உங்கள் OTP கோரிக்கையில் உதவ முடியும்.

வணக்கம்,
TVS Credit Customer Service`,
    };
    return phoneErrorTemplates[language] || phoneErrorTemplates.en;
  }

  const templates = {
    en: `Hi ${customerName}! 👋

I'd be happy to help you with your request. To provide you with the most accurate assistance, I need a bit more information.

Could you please provide the following details: ${missingText}?

For example, you can say something like:
• "My transaction ID is TXN123456 and the amount is ₹1500"
• "My phone number is 9876543210"

Once you provide this information, I'll be able to assist you right away! 

Best regards,
TVS Credit Customer Service`,
    hi: `नमस्ते ${customerName}! 👋

मैं आपकी सहायता करने में खुशी होगी। आपको सबसे सटीक सहायता प्रदान करने के लिए, मुझे कुछ अतिरिक्त जानकारी की आवश्यकता है।

कृपया निम्नलिखित विवरण प्रदान करें: ${missingText}?

उदाहरण के लिए, आप कुछ इस तरह कह सकते हैं:
• "मेरा transaction ID TXN123456 है और राशि ₹1500 है"
• "मेरा फोन नंबर 9876543210 है"

एक बार जब आप यह जानकारी प्रदान करेंगे, तो मैं तुरंत आपकी सहायता कर सकूंगा!

सादर,
TVS Credit Customer Service`,
    ta: `வணக்கம் ${customerName}! 👋

உங்களுக்கு உதவுவதில் மகிழ்ச்சியடைவேன். உங்களுக்கு மிகவும் துல்லியமான உதவியை வழங்க, எனக்கு சில கூடுதல் தகவல்கள் தேவை.

தயவுசெய்து பின்வரும் விவரங்களை வழங்கவும்: ${missingText}?

எடுத்துக்காட்டாக, நீங்கள் இதைப் போன்று சொல்லலாம்:
• "என் பரிவர்த்தனை ID TXN123456 மற்றும் தொகை ₹1500"
• "என் தொலைபேசி எண் 9876543210"

நீங்கள் இந்த தகவலை வழங்கியவுடன், நான் உடனடியாக உங்களுக்கு உதவ முடியும்!

வணக்கம்,
TVS Credit Customer Service`,
  };

  return templates[language] || templates.en;
}

/**
 * Validate decision result
 * @param {Object} result - Decision result
 * @returns {boolean} - True if valid
 */
export function validateDecisionResult(result) {
  if (!result || typeof result !== "object") {
    return false;
  }

  const requiredFields = ["action", "confidence", "explanation"];
  for (const field of requiredFields) {
    if (!(field in result)) {
      return false;
    }
  }

  const validActions = ["auto_resolve", "needs_human", "clarify"];
  if (!validActions.includes(result.action)) {
    return false;
  }

  if (
    typeof result.confidence !== "number" ||
    result.confidence < 0 ||
    result.confidence > 1
  ) {
    return false;
  }

  return true;
}

export default {
  decideAction,
  generateClarificationMessage,
  validateDecisionResult,
};
