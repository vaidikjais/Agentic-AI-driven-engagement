/**
 * Demo Orchestrator for TVS Credit Agentic Ticketing
 *
 * Implements deterministic pipeline for three-scenario demo with
 * high accuracy and idempotent process event logging.
 */

import { maskPII, restorePII } from "./piiMask.js";
import {
  extractEntities,
  validateEntitiesWithDb,
  getRequiredEntities,
  hasRequiredEntities,
} from "./entityExtractor.mjs";
import {
  decideAction,
  generateClarificationMessage,
} from "./decisionMaker.mjs";
import RAGClient from "./ragClient.mjs";
import mongoClient from "./mongoClient.js";
import { DEMO } from "../config/demoConfig.mjs";
import {
  appendMessage,
  fetchRecentMessages,
  hashText,
} from "./conversationClient.mjs";
import { buildContextBlock } from "./contextBuilder.mjs";
import { summarizer } from "./summarizer.mjs";
import AIClient from "./aiClient.js";

// Import mock tools
import * as paymentGateway from "./tools/mockPaymentGateway.mjs";
import * as otpTool from "./tools/mockOTP.mjs";
import * as ticketTool from "./tools/ticketTool.mjs";

class DemoOrchestrator {
  constructor() {
    this.ragClient = new RAGClient();
    this.aiClient = new AIClient();
    this.config = DEMO;
  }

  /**
   * Process incoming customer message through deterministic pipeline
   * @param {Object} request - Incoming request
   * @returns {Promise<Object>} - Processing result
   */
  async processMessage(request) {
    const startTime = Date.now();
    const requestId = request.request_id || this.generateRequestId();

    try {
      console.log(`🚀 Processing request: ${requestId}`);

      // Step 1: PII Masking
      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.PII_MASKED,
        "started"
      );
      const { maskedText, tokens } = maskPII(request.text);
      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.PII_MASKED,
        "success",
        {
          original_length: request.text.length,
          masked_length: maskedText.length,
          tokens_found: Object.keys(tokens).length,
          tokens: Object.keys(tokens), // Store token keys for restoration
        }
      );

      // Step 2: User Mapping (if provided)
      let mappedUser = null;
      if (request.mappedUser) {
        await this.logProcessEvent(
          requestId,
          DEMO.PROCESS_STEPS.USER_MAPPED,
          "started"
        );
        mappedUser = request.mappedUser;
        await this.logProcessEvent(
          requestId,
          DEMO.PROCESS_STEPS.USER_MAPPED,
          "success",
          {
            mappingMethod: request.userMapping?.method || "unknown",
            mappedUserId: mappedUser.userId,
            userPreferredLang: mappedUser.userDoc?.preferred_lang,
          }
        );
      }

      // Step 2.5: Conversation Memory - Store user message and build context
      const userId = mappedUser?.userId || request.userId || "anonymous";
      // Use existing sessionId if provided, otherwise generate a new one
      const sessionId = request.sessionId || this.generateSessionId(userId);

      // Compute hash BEFORE storing masked variant (hash of raw original text)
      const textHash = hashText(request.text || "");

      // 1) append user message (masked)
      await appendMessage({
        userId,
        sessionId,
        role: "user",
        textMasked: maskedText,
        textHash,
      });

      // 2) fetch recent messages
      const recentMessages = await fetchRecentMessages({
        userId,
        sessionId,
        limit: 20,
        withinMinutes: 120,
      });

      // 3) fetch relevant memories with RAG
      const memories = await this.ragClient
        .retrieveDocs(maskedText, {
          topK: 3,
          scoreThreshold: 0.4,
        })
        .catch(() => ({ docs: [] }));

      // 4) build context block
      const contextBlock = await buildContextBlock({
        recentMsgs: recentMessages,
        memories: memories.docs || [],
        summarizerInstance: summarizer,
      });

      // Step 3: Translation to English (if needed)
      let englishText = maskedText;
      const userLanguage = request.lang || "en";

      if (userLanguage !== "en" && userLanguage !== "auto") {
        await this.logProcessEvent(
          requestId,
          DEMO.PROCESS_STEPS.TRANSLATION_TO_ENGLISH,
          "started"
        );

        try {
          englishText = await this.aiClient.translateToEnglish(
            maskedText,
            userLanguage
          );
          await this.logProcessEvent(
            requestId,
            DEMO.PROCESS_STEPS.TRANSLATION_TO_ENGLISH,
            "success",
            {
              source_lang: userLanguage,
              target_lang: "en",
              original_length: maskedText.length,
              translated_length: englishText.length,
            }
          );
        } catch (error) {
          console.error("Translation error:", error);
          await this.logProcessEvent(
            requestId,
            DEMO.PROCESS_STEPS.TRANSLATION_TO_ENGLISH,
            "error",
            { error: error.message }
          );
          // Continue with original text if translation fails
          englishText = maskedText;
        }
      } else {
        await this.logProcessEvent(
          requestId,
          DEMO.PROCESS_STEPS.LANGUAGE_DETECTED,
          "success",
          {
            detected_lang: userLanguage,
            user_preferred_lang: userLanguage,
            translation_skipped: true,
          }
        );
      }

      // Step 4: Entity Extraction
      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.ENTITY_EXTRACTED,
        "started"
      );
      const entityResult = extractEntities(englishText);
      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.ENTITY_EXTRACTED,
        "success",
        {
          entities: entityResult.entities,
          missing: entityResult.missing,
          entity_count: Object.values(entityResult.entities).filter(
            (v) => v !== null
          ).length,
        }
      );

      // Step 5: Entity Validation
      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.ENTITY_VALIDATED,
        "started"
      );
      const validation = await validateEntitiesWithDb(
        entityResult.entities,
        mappedUser?.userId || request.userId
      );

      // Additional phone number validation if user is mapped
      if (mappedUser && entityResult.entities.phone) {
        const phoneValidation = await this.validatePhoneNumber(
          entityResult.entities.phone,
          mappedUser.userDoc.phone
        );
        validation.phoneValidation = phoneValidation;
      }

      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.ENTITY_VALIDATED,
        "success",
        {
          valid: validation.valid,
          details: validation.details,
          phoneValidation: validation.phoneValidation,
        }
      );

      // Step 6: Intent Classification (heuristic-based for demo)
      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.CLASSIFICATION,
        "started"
      );
      const intent = this.classifyIntent(englishText, entityResult.entities);
      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.CLASSIFICATION,
        "success",
        {
          intent: intent,
          confidence: 0.9, // High confidence for demo
          method: "heuristic",
        }
      );

      // Step 7: Skip entity validation for focused scenarios
      // We'll handle missing entities in the tool execution phase

      // Step 7: RAG Retrieval (already done in Step 2.5, but log it)
      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.RAG_RETRIEVED,
        "success",
        {
          documents_retrieved: memories.docs?.length || 0,
          top_score: memories.topScore || 0,
          weak_evidence: memories.weakEvidence || true,
        }
      );

      // Step 8: Decision Making
      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.DECISION_MADE,
        "started"
      );
      const decision = decideAction({
        intent,
        confidence: 0.9,
        entities: entityResult.entities,
        validation,
        ragDocs: memories.docs || [],
        mappedUser,
        contextBlock,
      });
      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.DECISION_MADE,
        "success",
        {
          action: decision.action,
          tool: decision.tool,
          confidence: decision.confidence,
          explanation: decision.explanation,
          phoneValidationError: decision.phoneValidationError,
        }
      );

      // Step 9: Tool Execution (if auto_resolve)
      let toolResult = null;
      if (decision.action === "auto_resolve" && decision.tool) {
        await this.logProcessEvent(
          requestId,
          DEMO.PROCESS_STEPS.TOOL_CALLED,
          "started"
        );
        toolResult = await this.executeTool(
          decision.tool,
          entityResult.entities,
          requestId
        );
        await this.logProcessEvent(
          requestId,
          DEMO.PROCESS_STEPS.TOOL_CALLED,
          "success",
          {
            tool: decision.tool,
            result: toolResult.result,
            success: toolResult.result === "SUCCESS",
          }
        );
      }

      // Step 10: Ticket Creation (only for OTP and EMI change scenarios)
      let ticketResult = null;
      if (decision.shouldCreateTicket) {
        await this.logProcessEvent(
          requestId,
          DEMO.PROCESS_STEPS.TICKET_CREATED,
          "started"
        );

        // Determine ticket status based on scenario
        let ticketStatus = "open";
        let requiresApproval = false;

        if (intent === "OTP_NOT_RECEIVED") {
          // OTP tickets are auto-resolved when tool succeeds
          ticketStatus = toolResult?.result === "SUCCESS" ? "resolved" : "open";
          requiresApproval = false;
        } else if (intent === "EMI_CHANGE") {
          // EMI change tickets always need human approval
          ticketStatus = "pending_approval";
          requiresApproval = true;
        }

        ticketResult = await ticketTool.createTicket({
          requestId,
          userId: request.userId,
          intent,
          maskedText,
          evidence: memories.docs,
          priority: decision.priority || "medium",
          status: ticketStatus,
          action: decision.action,
          requiresApproval: requiresApproval,
        });
        await this.logProcessEvent(
          requestId,
          DEMO.PROCESS_STEPS.TICKET_CREATED,
          "success",
          {
            ticket_id: ticketResult?.ticket_id,
            status: ticketResult?.ticket?.status,
            requires_approval: requiresApproval,
          }
        );
      }

      // Step 11: Generate Deterministic Response
      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.FINAL_RESPONSE_SENT,
        "started"
      );

      // Generate dynamic response using LLM (in English) with context
      let englishResponse;

      // If clarification is needed, generate specific clarification message
      if (decision.action === "clarify") {
        const { generateClarificationMessage } = await import(
          "./decisionMaker.mjs"
        );
        englishResponse = generateClarificationMessage(
          [decision.missingInfo],
          userLanguage,
          mappedUser?.userDoc?.name || "Customer",
          decision.phoneValidationError
        );
      } else {
        englishResponse = await this.generateDynamicResponse(
          decision,
          toolResult,
          "en", // Always generate in English first
          mappedUser, // Pass mapped user for customer name
          contextBlock, // Pass conversation context
          recentMessages // Pass conversation history
        );
      }

      // Translate response back to user's language if needed
      let userMessage = englishResponse;
      if (userLanguage !== "en" && userLanguage !== "auto") {
        await this.logProcessEvent(
          requestId,
          DEMO.PROCESS_STEPS.TRANSLATION_TO_USER_LANG,
          "started"
        );

        try {
          // Mask PII in the English response before translation
          const { maskedText: maskedEnglishResponse, tokens: responseTokens } =
            maskPII(englishResponse);

          // Translate the masked response
          const translatedResponse =
            await this.aiClient.translateToUserLanguage(
              maskedEnglishResponse,
              userLanguage
            );

          // Restore PII in the translated response
          userMessage = restorePII(translatedResponse, responseTokens);

          await this.logProcessEvent(
            requestId,
            DEMO.PROCESS_STEPS.TRANSLATION_TO_USER_LANG,
            "success",
            {
              source_lang: "en",
              target_lang: userLanguage,
              original_length: englishResponse.length,
              translated_length: userMessage.length,
              pii_tokens_restored: Object.keys(responseTokens).length,
            }
          );
        } catch (error) {
          console.error("Translation error:", error);
          await this.logProcessEvent(
            requestId,
            DEMO.PROCESS_STEPS.TRANSLATION_TO_USER_LANG,
            "error",
            { error: error.message }
          );
          // Use English response if translation fails
          userMessage = englishResponse;
        }
      }

      // Append assistant reply to conversation
      const assistantMasked = maskPII(userMessage).maskedText;
      await appendMessage({
        userId,
        sessionId,
        role: "assistant",
        textMasked: assistantMasked,
        textHash: hashText(assistantMasked),
      });

      await this.logProcessEvent(
        requestId,
        DEMO.PROCESS_STEPS.FINAL_RESPONSE_SENT,
        "success",
        {
          response_length: userMessage.length,
          language: request.lang || "en",
          has_context: contextBlock.length > 0,
        }
      );

      return {
        request_id: requestId,
        ticket_id: ticketResult?.ticket_id || null,
        action: decision.action,
        user_message: userMessage,
        status: "ok",
        processing_time_ms: Date.now() - startTime,
        session_id: sessionId,
        user_id: userId,
      };
    } catch (error) {
      console.error("Error processing message:", error);
      await this.logProcessEvent(requestId, "error", "error", {
        error: error.message,
        stack: error.stack,
      });

      return {
        request_id: requestId,
        action: "needs_human",
        user_message:
          "I apologize, but I encountered an error processing your request. Please contact our support team.",
        status: "error",
        processing_time_ms: Date.now() - startTime,
      };
    }
  }

  /**
   * Enhanced intent classification with comprehensive intent recognition
   * @param {string} maskedText - Masked text
   * @param {Object} entities - Extracted entities
   * @returns {string} - Intent
   */
  classifyIntent(maskedText, entities) {
    const text = maskedText.toLowerCase();

    // OTP-related intents
    if (
      text.includes("otp") &&
      (text.includes("not") ||
        text.includes("didn't") ||
        text.includes("didn't") ||
        text.includes("resend") ||
        text.includes("again") ||
        text.includes("receive"))
    ) {
      return "OTP_NOT_RECEIVED";
    }

    if (
      text.includes("otp") &&
      (text.includes("request") || text.includes("need"))
    ) {
      return "OTP_REQUEST";
    }

    if (
      text.includes("otp") &&
      (text.includes("issue") || text.includes("problem"))
    ) {
      return "OTP_ISSUE";
    }

    // Payment-related intents
    if (
      (text.includes("payment") || text.includes("emi")) &&
      (text.includes("failed") ||
        text.includes("fail") ||
        text.includes("not working"))
    ) {
      return "PAYMENT_FAILURE";
    }

    if (
      (text.includes("payment") || text.includes("emi")) &&
      (text.includes("issue") ||
        text.includes("problem") ||
        text.includes("error"))
    ) {
      return "PAYMENT_ISSUE";
    }

    if (
      (text.includes("payment") || text.includes("emi")) &&
      (text.includes("retry") ||
        text.includes("again") ||
        text.includes("resend"))
    ) {
      return "PAYMENT_RETRY";
    }

    // EMI-related intents - Enhanced detection for EMI change requests
    if (
      text.includes("emi") &&
      (text.includes("change") ||
        text.includes("modify") ||
        text.includes("update") ||
        text.includes("waive") ||
        text.includes("waiver"))
    ) {
      return "EMI_CHANGE";
    }

    // Enhanced EMI change detection for detailed responses
    if (
      (text.includes("employment") ||
        text.includes("salary") ||
        text.includes("income")) &&
      (text.includes("reduced") ||
        text.includes("change") ||
        text.includes("new") ||
        text.includes("previous"))
    ) {
      return "EMI_CHANGE";
    }

    // EMI change detection for financial hardship scenarios
    if (
      (text.includes("financial") ||
        text.includes("hardship") ||
        text.includes("job change")) &&
      (text.includes("emi") ||
        text.includes("amount") ||
        text.includes("salary"))
    ) {
      return "EMI_CHANGE";
    }

    // EMI change detection for document-based responses
    if (
      (text.includes("documents") ||
        text.includes("employment letter") ||
        text.includes("salary slip")) &&
      (text.includes("emi") ||
        text.includes("amount") ||
        text.includes("change"))
    ) {
      return "EMI_CHANGE";
    }

    if (
      text.includes("emi") &&
      (text.includes("wrong") ||
        text.includes("mismatch") ||
        text.includes("different"))
    ) {
      return "EMI_MISMATCH";
    }

    // Balance-related intents
    if (
      text.includes("balance") ||
      text.includes("statement") ||
      (text.includes("account") && text.includes("amount"))
    ) {
      return "BALANCE_INQUIRY";
    }

    // Transaction-related intents
    if (
      text.includes("transaction") &&
      (text.includes("status") ||
        text.includes("verify") ||
        text.includes("check"))
    ) {
      return "TRANSACTION_VERIFICATION";
    }

    // Refund-related intents
    if (text.includes("refund") || text.includes("return money")) {
      return "REFUND_REQUEST";
    }

    // Waiver-related intents
    if (text.includes("waiver") || text.includes("waive")) {
      return "WAIVER_REQUEST";
    }

    // Account-related intents
    if (
      text.includes("account") &&
      (text.includes("issue") ||
        text.includes("problem") ||
        text.includes("error"))
    ) {
      return "ACCOUNT_ISSUE";
    }

    // Default to general inquiry
    return "GENERAL_INQUIRY";
  }

  /**
   * Execute tool based on decision
   * @param {string} toolName - Tool to execute
   * @param {Object} entities - Extracted entities
   * @param {string} requestId - Request ID
   * @returns {Object} - Tool result
   */
  async executeTool(toolName, entities, requestId) {
    try {
      switch (toolName) {
        case "triggerReconciliation":
          return await paymentGateway.triggerReconciliation(entities.txn);

        case "resendOTP":
          // Get phone from entities or user record
          let phone = entities.phone;
          if (!phone) {
            // Fallback to user record - try to get from mapped user
            const db = mongoClient.db;
            const usersCollection = db.collection("users");
            const user = await usersCollection.findOne({
              user_id: requestId.split("_")[1],
            });
            phone = user?.phone;
          }

          // If still no phone, use a default for demo
          if (!phone) {
            phone = "+919876543210"; // Default demo phone
          }

          return await otpTool.resendOTP(phone);

        default:
          return {
            result: "FAILED",
            error: `Unknown tool: ${toolName}`,
          };
      }
    } catch (error) {
      console.error(`Error executing tool ${toolName}:`, error);
      return {
        result: "FAILED",
        error: error.message,
      };
    }
  }

  /**
   * Generate user response based on decision and tool result
   * @param {Object} decision - Decision result
   * @param {Object} toolResult - Tool execution result
   * @param {string} language - User's preferred language
   * @returns {string} - User message
   */
  generateResponse(decision, toolResult, language = "en") {
    const responses = {
      en: {
        auto_resolve_success:
          "Your request has been processed successfully. The issue has been resolved automatically.",
        auto_resolve_failed:
          "I attempted to resolve your request automatically, but encountered an issue. Your request has been escalated to our support team.",
        needs_human:
          "Your request requires human review. Our support team will contact you shortly.",
        clarify: "I need some additional information to help you better.",
      },
      hi: {
        auto_resolve_success:
          "आपका अनुरोध सफलतापूर्वक संसाधित किया गया है। समस्या स्वचालित रूप से हल हो गई है।",
        auto_resolve_failed:
          "मैंने आपके अनुरोध को स्वचालित रूप से हल करने का प्रयास किया, लेकिन एक समस्या आई। आपका अनुरोध हमारी सहायता टीम को भेज दिया गया है।",
        needs_human:
          "आपके अनुरोध की मानव समीक्षा आवश्यक है। हमारी सहायता टीम जल्द ही आपसे संपर्क करेगी।",
        clarify:
          "मुझे आपकी बेहतर सहायता के लिए कुछ अतिरिक्त जानकारी की आवश्यकता है।",
      },
      ta: {
        auto_resolve_success:
          "உங்கள் கோரிக்கை வெற்றிகரமாக செயல்படுத்தப்பட்டது. பிரச்சினை தானாகவே தீர்க்கப்பட்டது.",
        auto_resolve_failed:
          "உங்கள் கோரிக்கையை தானாக தீர்க்க முயற்சித்தேன், ஆனால் ஒரு பிரச்சினை ஏற்பட்டது. உங்கள் கோரிக்கை எங்கள் ஆதரவு குழுவிற்கு அனுப்பப்பட்டது.",
        needs_human:
          "உங்கள் கோரிக்கைக்கு மனித மதிப்பாய்வு தேவை. எங்கள் ஆதரவு குழு விரைவில் உங்களைத் தொடர்பு கொள்ளும்.",
        clarify:
          "உங்களுக்கு சிறந்த உதவி செய்ய எனக்கு சில கூடுதல் தகவல்கள் தேவை.",
      },
    };

    const langResponses = responses[language] || responses.en;

    if (decision.action === "auto_resolve") {
      if (toolResult && toolResult.result === "SUCCESS") {
        return langResponses.auto_resolve_success;
      } else {
        return langResponses.auto_resolve_failed;
      }
    } else if (decision.action === "needs_human") {
      return langResponses.needs_human;
    } else {
      return langResponses.clarify;
    }
  }

  /**
   * Log process event (idempotent)
   * @param {string} requestId - Request ID
   * @param {string} step - Process step
   * @param {string} status - Step status
   * @param {Object} detail - Step details
   */
  async logProcessEvent(requestId, step, status, detail = {}) {
    try {
      const db = await mongoClient.getDb();
      const collection = db.collection("process_events");

      // Check if event already exists
      const existingEvent = await collection.findOne({
        request_id: requestId,
        step: step,
      });

      const event = {
        request_id: requestId,
        step: step,
        status: status,
        detail: detail,
        timestamp: new Date(),
      };

      if (existingEvent) {
        // Update existing event
        await collection.updateOne(
          { request_id: requestId, step: step },
          { $set: { ...event, updated_at: new Date() } }
        );
      } else {
        // Insert new event
        await collection.insertOne(event);
      }
    } catch (error) {
      console.error("Error logging process event:", error);
    }
  }

  /**
   * Generate dynamic response using LLM based on decision and tool result
   * @param {Object} decision - Decision result
   * @param {Object} toolResult - Tool execution result
   * @param {string} language - User's preferred language
   * @returns {Promise<string>} - Response message
   */
  /**
   * Generate dynamic response using LLM with customer name from database
   * @param {Object} decision - Decision result
   * @param {Object} toolResult - Tool execution result
   * @param {string} language - User's preferred language
   * @param {Object} mappedUser - Mapped user from database
   * @param {string} contextBlock - Conversation context
   * @returns {Promise<string>} - Response message
   */
  async generateDynamicResponse(
    decision,
    toolResult,
    language = "en",
    mappedUser = null,
    contextBlock = "",
    recentMessages = []
  ) {
    // Get customer name from mapped user
    const customerName = mappedUser?.userDoc?.name || "Customer";

    const systemPrompt = `You are a helpful customer service agent for TVS Credit. Generate a professional, empathetic response based on the decision and tool result.

Guidelines:
- Always use the customer's actual name: ${customerName}
- Be concise and clear
- Show empathy and understanding
- Provide specific next steps when applicable
- Maintain a professional but friendly tone
- If a tool was executed successfully, acknowledge it
- If human intervention is needed, explain why and set expectations
- If clarification is needed, ask specific questions about missing information
- IMPORTANT: Use the conversation context to understand what the customer is asking for
- If this is a follow-up response where the customer provided previously requested information, acknowledge that you received their information and proceed with the resolution
- If the customer provided a phone number, validate it against their registered number
- If phone number doesn't match, politely inform them and ask for the correct number
- If the customer provided transaction details after being asked, acknowledge receipt and proceed with the appropriate action

Customer Name: ${customerName}
Decision: ${decision.action}
Explanation: ${decision.explanation}
Tool Result: ${toolResult ? JSON.stringify(toolResult) : "No tool executed"}

CONVERSATION CONTEXT:
The conversation context below shows the previous messages in this conversation. Use this to understand what information was previously requested and what the customer is responding to.

${
  contextBlock
    ? `CONTEXT_START
${contextBlock}
CONTEXT_END`
    : "No previous conversation context available."
}`;

    const userMessage = `Generate a customer service response for the following scenario:
- Customer Name: ${customerName}
- Action: ${decision.action}
- Tool executed: ${decision.tool || "None"}
- Tool result: ${toolResult?.result || "N/A"}
- Success: ${toolResult?.result === "SUCCESS" ? "Yes" : "No"}

IMPORTANT: 
- If this is a follow-up response where the customer provided information you previously requested, acknowledge that you received their information and proceed with the resolution
- If the customer provided transaction details, phone number, or other requested information, acknowledge receipt and take the appropriate action
- Use the conversation context to understand the flow of the conversation and respond appropriately

Please provide a helpful response that addresses the customer's needs and uses their actual name.`;

    try {
      const result = await this.aiClient.generate({
        systemPrompt,
        contextBlock,
        userMessage,
        maxTokens: 300,
        conversationHistory: recentMessages,
      });

      return result.text.trim();
    } catch (error) {
      console.error("Error generating dynamic response:", error);
      // Fallback to hardcoded response with customer name
      return this.generateFallbackResponse(
        decision,
        toolResult,
        language,
        customerName
      );
    }
  }

  /**
   * Generate fallback response with customer name when LLM fails
   * @param {Object} decision - Decision result
   * @param {Object} toolResult - Tool execution result
   * @param {string} language - User's preferred language
   * @param {string} customerName - Customer's actual name
   * @returns {string} - Response message
   */
  generateFallbackResponse(
    decision,
    toolResult,
    language = "en",
    customerName = "Customer"
  ) {
    const responses = {
      en: {
        OTP_NOT_RECEIVED_SUCCESS: `Dear ${customerName},

Thank you for reaching out to us. I'm pleased to inform you that your OTP has been successfully resent to your registered phone number. Please check your messages for the new OTP, which will be valid for the next 5 minutes.

If you have any further questions or need additional assistance, please don't hesitate to contact us.

Best regards,
TVS Credit Customer Service`,
        OTP_NOT_RECEIVED_FAILED: `Dear ${customerName},

I apologize, but there was an issue resending your OTP. Our technical team has been notified and is working to resolve this issue. Please try again in a few minutes, or contact our support team for immediate assistance.

We appreciate your patience and understanding.

Best regards,
TVS Credit Customer Service`,
        EMI_CHANGE: `Dear ${customerName},

Thank you for reaching out to us regarding the discrepancy in your EMI amount. I understand your concern and want to assure you that we take such matters seriously.

Your request has been received and will be reviewed by our finance team. This process typically takes 24-48 hours for verification and resolution. You will receive an update via SMS and email once the review is complete.

In the meantime, if you have any questions or need immediate assistance, please don't hesitate to contact us.

Thank you for your patience and understanding.

Best regards,
TVS Credit Customer Service`,
        CLARIFY: `Dear ${customerName},

Thank you for contacting TVS Credit Support. I'd be happy to help you with your request.

To provide you with the most accurate assistance, I need a bit more information. Could you please provide the following details:

- Transaction ID (if applicable)
- Amount involved (if applicable)
- Phone number (if you need OTP assistance)

Once I have this information, I'll be able to assist you more effectively.

Best regards,
TVS Credit Customer Service`,
        IGNORE: `Dear ${customerName},

Thank you for contacting TVS Credit Support. I'm here to help you with any questions or concerns you may have.

How can I assist you today?

Best regards,
TVS Credit Customer Service`,
      },
      hi: {
        OTP_NOT_RECEIVED_SUCCESS: `प्रिय ${customerName},

हमसे संपर्क करने के लिए धन्यवाद। मुझे आपको सूचित करते हुए खुशी हो रही है कि आपका OTP आपके पंजीकृत फोन नंबर पर सफलतापूर्वक पुनः भेजा गया है। नया OTP प्राप्त करने के लिए कृपया अपने संदेशों की जांच करें, जो अगले 5 मिनट तक वैध होगा।

यदि आपके कोई और प्रश्न हैं या अतिरिक्त सहायता की आवश्यकता है, तो कृपया हमसे संपर्क करने में संकोच न करें।

सादर,
TVS Credit Customer Service`,
        EMI_CHANGE: `प्रिय ${customerName},

आपके EMI राशि में विसंगति के बारे में हमसे संपर्क करने के लिए धन्यवाद। मैं आपकी चिंता को समझता हूं और आपको आश्वस्त करना चाहता हूं कि हम ऐसे मामलों को गंभीरता से लेते हैं।

आपका अनुरोध प्राप्त हो गया है और हमारी वित्त टीम द्वारा समीक्षा की जाएगी। यह प्रक्रिया आमतौर पर सत्यापन और समाधान के लिए 24-48 घंटे लेती है। समीक्षा पूरी होने के बाद आपको SMS और ईमेल के माध्यम से अपडेट मिलेगा।

इस बीच, यदि आपके कोई प्रश्न हैं या तत्काल सहायता की आवश्यकता है, तो कृपया हमसे संपर्क करने में संकोच न करें।

आपके धैर्य और समझ के लिए धन्यवाद।

सादर,
TVS Credit Customer Service`,
        CLARIFY: `प्रिय ${customerName},

TVS Credit Support से संपर्क करने के लिए धन्यवाद। मैं आपके अनुरोध में आपकी सहायता करने में प्रसन्न हूं।

आपको सबसे सटीक सहायता प्रदान करने के लिए, मुझे थोड़ी और जानकारी की आवश्यकता है। कृपया निम्नलिखित विवरण प्रदान करें:

- लेनदेन ID (यदि लागू हो)
- शामिल राशि (यदि लागू हो)
- फोन नंबर (यदि आपको OTP सहायता की आवश्यकता है)

एक बार जब मेरे पास यह जानकारी होगी, तो मैं आपकी अधिक प्रभावी ढंग से सहायता कर सकूंगा।

सादर,
TVS Credit Customer Service`,
      },
      ta: {
        OTP_NOT_RECEIVED_SUCCESS: `அன்புள்ள ${customerName},

எங்களைத் தொடர்பு கொண்டதற்கு நன்றி. உங்கள் OTP உங்கள் பதிவுசெய்யப்பட்ட தொலைபேசி எண்ணுக்கு வெற்றிகரமாக மீண்டும் அனுப்பப்பட்டது என்பதை உங்களுக்குத் தெரிவிக்க மகிழ்ச்சியடைகிறேன். புதிய OTP பெற உங்கள் செய்திகளை சரிபார்க்கவும், இது அடுத்த 5 நிமிடங்களுக்கு செல்லுபடியாகும்.

உங்களுக்கு மேலும் கேள்விகள் இருந்தால் அல்லது கூடுதல் உதவி தேவைப்பட்டால், எங்களைத் தொடர்பு கொள்ள தயங்க வேண்டாம்.

வணக்கம்,
TVS Credit Customer Service`,
        EMI_CHANGE: `அன்புள்ள ${customerName},

உங்கள் EMI தொகையில் உள்ள முரண்பாட்டைப் பற்றி எங்களைத் தொடர்பு கொண்டதற்கு நன்றி. உங்கள் கவலையை நான் புரிந்துகொள்கிறேன், இதுபோன்ற விஷயங்களை நாங்கள் தீவிரமாக எடுத்துக்கொள்கிறோம் என்பதை உங்களுக்கு உறுதிப்படுத்த விரும்புகிறேன்.

உங்கள் கோரிக்கை பெறப்பட்டது மற்றும் எங்கள் நிதி குழுவால் மறுஆய்வு செய்யப்படும். இந்த செயல்முறை பொதுவாக சரிபார்ப்பு மற்றும் தீர்வுக்கு 24-48 மணிநேரம் எடுக்கும். மறுஆய்வு முடிந்தவுடன் SMS மற்றும் மின்னஞ்சல் மூலம் புதுப்பிப்பு கிடைக்கும்.

இதற்கிடையில், உங்களுக்கு ஏதேனும் கேள்விகள் இருந்தால் அல்லது உடனடி உதவி தேவைப்பட்டால், எங்களைத் தொடர்பு கொள்ள தயங்க வேண்டாம்.

உங்கள் பொறுமை மற்றும் புரிதலுக்கு நன்றி.

வணக்கம்,
TVS Credit Customer Service`,
        CLARIFY: `அன்புள்ள ${customerName},

TVS Credit Support ஐத் தொடர்பு கொண்டதற்கு நன்றி. உங்கள் கோரிக்கையில் உதவுவதில் மகிழ்ச்சியடைகிறேன்.

உங்களுக்கு மிகவும் துல்லியமான உதவியை வழங்க, எனக்கு இன்னும் கொஞ்சம் தகவல் தேவை. தயவுசெய்து பின்வரும் விவரங்களை வழங்கவும்:

- பரிவர்த்தனை ID (பொருந்தினால்)
- தொடர்புடைய தொகை (பொருந்தினால்)
- தொலைபேசி எண் (OTP உதவி தேவைப்பட்டால்)

என்னிடம் இந்த தகவல் இருக்கும்போது, உங்களுக்கு மிகவும் பயனுள்ளதாக உதவ முடியும்.

வணக்கம்,
TVS Credit Customer Service`,
      },
    };

    const langResponses = responses[language] || responses.en;

    // Scenario 1: OTP Not Received
    if (decision.action === "auto_resolve" && decision.tool === "resendOTP") {
      if (toolResult && toolResult.result === "SUCCESS") {
        return langResponses.OTP_NOT_RECEIVED_SUCCESS;
      } else {
        return langResponses.OTP_NOT_RECEIVED_FAILED;
      }
    }

    // Scenario 2: EMI Change
    if (
      decision.action === "needs_human" &&
      decision.explanation.includes("EMI change")
    ) {
      return langResponses.EMI_CHANGE;
    }

    // Scenario 3: Clarification needed
    if (decision.action === "clarify") {
      return langResponses.CLARIFY;
    }

    // All other cases - ignore
    return langResponses.IGNORE;
  }

  /**
   * Generate unique request ID
   * @returns {string} - Request ID
   */
  generateRequestId() {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 4);
    return `req_${timestamp}_${random}`;
  }

  /**
   * Generate session ID for user
   * @param {string} userId - User ID
   * @returns {string} - Session ID
   */
  generateSessionId(userId) {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 4);
    return `session_${userId}_${timestamp}_${random}`;
  }

  /**
   * Validate phone number against user's registered number
   * @param {string} providedPhone - Phone number provided by user
   * @param {string} registeredPhone - Phone number from user database
   * @returns {Object} - Validation result
   */
  async validatePhoneNumber(providedPhone, registeredPhone) {
    if (!providedPhone || !registeredPhone) {
      return {
        valid: false,
        reason: "Missing phone number data",
      };
    }

    // Normalize both phone numbers for comparison
    const normalizePhone = (phone) => {
      return phone.replace(/\D/g, "").replace(/^91/, "");
    };

    const normalizedProvided = normalizePhone(providedPhone);
    const normalizedRegistered = normalizePhone(registeredPhone);

    const isValid = normalizedProvided === normalizedRegistered;

    return {
      valid: isValid,
      provided: providedPhone,
      registered: registeredPhone,
      reason: isValid
        ? "Phone number matches registered number"
        : "Phone number does not match registered number",
    };
  }
}

export default DemoOrchestrator;
