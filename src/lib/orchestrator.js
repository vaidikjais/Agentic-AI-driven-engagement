/**
 * Main Orchestrator for TVS Credit Agentic Ticketing
 *
 * Coordinates PII masking, AI classification, tool execution, and decision making.
 */

import { maskPII, restorePII } from "./piiMask.js";
import AIClient from "./aiClient.js";
import RAGClient from "./ragClient.mjs";
import mongoClient from "./mongoClient.js";
import { extractEntities } from "./entityExtractor.js";
import {
  checkEntityCompleteness,
  generateClarificationMessage,
} from "../config/intents.js";
import {
  getDecisionPrompt,
  getToolSelectionPrompt,
  getClarificationPrompt,
  validateDecisionResult,
  validateToolSelectionResult,
  validateClarificationResult,
} from "../prompts/decision.js";

// Tool imports
import PaymentGatewayTool from "./tools/PaymentGatewayTool.js";
import OTPTool from "./tools/OTPTool.js";
import ReconciliationTool from "./tools/ReconciliationTool.js";

class Orchestrator {
  constructor() {
    this.aiClient = new AIClient();
    this.ragClient = new RAGClient();

    // Initialize tools
    this.tools = {
      payment: new PaymentGatewayTool(),
      otp: new OTPTool(),
      reconciliation: new ReconciliationTool(),
    };

    // Configuration
    this.config = {
      autoResolveThreshold:
        parseFloat(process.env.AUTO_RESOLVE_THRESHOLD) || 0.8,
      clarifyThreshold: parseFloat(process.env.CLARIFY_THRESHOLD) || 0.6,
      sensitiveIntents: ["WAIVER_REQUEST", "EMI_CHANGE", "REFUND"],
    };
  }

  /**
   * Process incoming customer message
   * @param {Object} request - Incoming request
   * @returns {Promise<Object>} - Processing result
   */
  async processMessage(request) {
    const startTime = Date.now();
    const requestId = request.request_id || mongoClient.generateRequestId();

    try {
      // Step 1: PII Masking
      await this.logProcessEvent(requestId, "pii_masked", "started");
      const { maskedText, tokens } = maskPII(request.text);
      await this.logProcessEvent(requestId, "pii_masked", "success", {
        original_length: request.text.length,
        masked_length: maskedText.length,
        tokens_found: Object.keys(tokens).length,
      });

      // Step 2: Entity Extraction
      await this.logProcessEvent(requestId, "entity_extracted", "started");
      const entityResult = extractEntities(maskedText);
      await this.logProcessEvent(requestId, "entity_extracted", "success", {
        entities: entityResult.entities,
        missing: entityResult.missing,
        entity_count: entityResult.entities.length,
      });

      // Step 3: Translation (if needed)
      let translatedText = maskedText;
      let translationProvider = null;
      if (request.lang && request.lang !== "en" && request.lang !== "auto") {
        await this.logProcessEvent(requestId, "translation", "started");
        try {
          translatedText = await this.aiClient.translateToEnglish(
            maskedText,
            request.lang
          );
          translationProvider = this.aiClient.mockMode
            ? "mock"
            : this.aiClient.openai
            ? "openai"
            : this.aiClient.gemini
            ? "gemini"
            : "mock";
          await this.logProcessEvent(requestId, "translation", "success", {
            source_lang: request.lang,
            translated_length: translatedText.length,
            provider: translationProvider,
          });
        } catch (error) {
          console.error("Translation failed, using fallback:", error);
          translatedText = maskedText; // Use original masked text as fallback
          await this.logProcessEvent(requestId, "translation", "error", {
            error: error.message,
            fallback_used: true,
          });
        }
      }

      // Step 3: RAG Retrieval
      await this.logProcessEvent(requestId, "rag_retrieval", "started");
      const ragContext = await this.ragClient.retrieve(translatedText, 3);
      await this.logProcessEvent(requestId, "rag_retrieval", "success", {
        documents_retrieved: ragContext.length,
        top_score: ragContext[0]?.score || 0,
      });

      // Step 4: AI Classification with Enhanced Prompt
      await this.logProcessEvent(requestId, "classification", "started");
      let classification;
      let classificationProvider = null;
      try {
        classification = await this.aiClient.classifyWithPrompt(translatedText);
        classificationProvider = this.aiClient.mockMode
          ? "mock"
          : this.aiClient.openai
          ? "openai"
          : this.aiClient.gemini
          ? "gemini"
          : "mock";
        await this.logProcessEvent(requestId, "classification", "success", {
          intent: classification.intent,
          confidence: classification.confidence,
          entities: classification.entities,
          missing: classification.missing,
          summary: classification.summary,
          provider: classificationProvider,
        });
      } catch (error) {
        console.error("Classification failed, using fallback:", error);
        // Use mock classification as fallback
        classification = this.aiClient.mockClassifyWithPrompt(translatedText);
        await this.logProcessEvent(requestId, "classification", "error", {
          error: error.message,
          fallback_used: true,
          provider: "mock",
        });
      }

      // Log LLM usage
      if (translationProvider || classificationProvider) {
        await this.logProcessEvent(requestId, "llm_used", "success", {
          translation_provider: translationProvider,
          classification_provider: classificationProvider,
          models_used: {
            openai: this.aiClient.openai ? "gpt-4o-mini" : null,
            gemini: this.aiClient.gemini ? "gemini-pro" : null,
          },
        });
      }

      // Step 5: Entity Completeness Check (using classification results)
      await this.logProcessEvent(requestId, "entity_check", "started");
      const entityCheck = {
        hasAllRequired: classification.missing.length === 0,
        missingEntities: classification.missing,
        foundEntities: classification.entities,
      };
      await this.logProcessEvent(requestId, "entity_check", "success", {
        intent: classification.intent,
        has_all_required: entityCheck.hasAllRequired,
        missing_entities: entityCheck.missingEntities,
        found_entities: entityCheck.foundEntities,
      });

      // Step 6: Decision Making (including clarification flow)
      await this.logProcessEvent(requestId, "decision_making", "started");
      const decision = await this.makeDecision(
        classification,
        ragContext,
        entityCheck
      );
      await this.logProcessEvent(requestId, "decision_making", "success", {
        final_action: decision.action,
        reasoning: decision.reasoning,
      });

      // Step 6: Tool Execution (if auto-resolve)
      let toolResults = [];
      if (decision.action === "auto_resolve" && decision.tools) {
        await this.logProcessEvent(requestId, "tool_execution", "started");
        toolResults = await this.executeTools(
          decision.tools,
          tokens,
          requestId,
          request
        );
        await this.logProcessEvent(requestId, "tool_execution", "success", {
          tools_executed: toolResults.length,
          successful_tools: toolResults.filter((r) => r.success).length,
        });
      }

      // Step 7: Create Ticket (if needed)
      let ticketId = null;
      if (decision.action !== "auto_resolve" || !decision.tools) {
        await this.logProcessEvent(requestId, "ticket_creation", "started");
        const ticket = await this.createTicket(
          request,
          classification,
          decision,
          requestId
        );
        ticketId = ticket.ticket_id;
        await this.logProcessEvent(requestId, "ticket_creation", "success", {
          ticket_id: ticketId,
          status: ticket.status,
        });
      }

      // Step 8: Handle Clarification Flow
      if (decision.action === "clarify") {
        await this.logProcessEvent(
          requestId,
          "clarification_requested",
          "pending",
          {
            missing_entities: decision.missingEntities || [],
            clarification_message: decision.clarificationMessage,
          }
        );
      }

      // Step 8: Generate Response
      const response = await this.generateResponse(
        decision,
        classification,
        toolResults,
        request.lang
      );

      const totalDuration = Date.now() - startTime;
      await this.logProcessEvent(requestId, "processing_complete", "success", {
        total_duration_ms: totalDuration,
        final_action: decision.action,
      });

      const result = {
        request_id: requestId,
        ticket_id: ticketId,
        action: decision.action,
        user_message: response,
        status: "ok",
        processing_time_ms: totalDuration,
      };

      // Add clarification message if needed
      if (decision.action === "clarify" && decision.clarificationMessage) {
        result.clarification_message = decision.clarificationMessage;
      }

      return result;
    } catch (error) {
      const totalDuration = Date.now() - startTime;
      await this.logProcessEvent(requestId, "processing_error", "error", {
        error: error.message,
        total_duration_ms: totalDuration,
      });

      return {
        request_id: requestId,
        action: "needs_human",
        user_message:
          "I apologize, but I encountered an error processing your request. A human agent will assist you shortly.",
        status: "error",
        error: error.message,
        processing_time_ms: totalDuration,
      };
    }
  }

  /**
   * Make decision based on classification and context
   * @param {Object} classification - AI classification result
   * @param {Array} ragContext - RAG retrieval context
   * @param {Object} entityCheck - Entity completeness check result
   * @returns {Promise<Object>} - Decision result
   */
  async makeDecision(classification, ragContext, entityCheck) {
    const { intent, confidence, entities, missing, summary } = classification;

    // Check if clarification is needed due to missing entities
    if (!entityCheck.hasAllRequired) {
      return {
        action: "clarify",
        reasoning: `Missing required entities: ${entityCheck.missingEntities.join(
          ", "
        )}`,
        tools: null,
        missingEntities: entityCheck.missingEntities,
        clarificationMessage: generateClarificationMessage(
          entityCheck.missingEntities
        ),
      };
    }

    // Always escalate sensitive intents
    if (this.config.sensitiveIntents.includes(intent)) {
      return {
        action: "needs_human",
        reasoning: `Sensitive intent '${intent}' requires human review`,
        tools: null,
      };
    }

    // Use AI for decision making with RAG context
    try {
      const decisionPrompt = getDecisionPrompt(
        intent,
        confidence,
        ragContext,
        entities
      );
      
      const decisionResult = await this.aiClient.classifyWithPrompt(
        decisionPrompt,
        decisionPrompt
      );
      
      if (validateDecisionResult(decisionResult)) {
        // If auto_resolve, determine tools
        if (decisionResult.action === "auto_resolve") {
          const toolPrompt = getToolSelectionPrompt(intent, entities);
          const toolResult = await this.aiClient.classifyWithPrompt(
            toolPrompt,
            toolPrompt
          );
          
          if (validateToolSelectionResult(toolResult)) {
            decisionResult.tools = toolResult.tools;
          } else {
            // Fallback to rule-based tool selection
            decisionResult.tools = this.determineTools(intent, classification);
          }
        }
        
        return decisionResult;
      }
    } catch (error) {
      console.error("AI decision making failed, using fallback:", error);
    }

    // Fallback to rule-based decision making
    if (confidence >= this.config.autoResolveThreshold) {
      // Determine tools needed based on intent
      const tools = this.determineTools(intent, classification);

      if (tools && tools.length > 0) {
        return {
          action: "auto_resolve",
          reasoning: `High confidence (${confidence}) and actionable intent`,
          tools,
        };
      } else {
        return {
          action: "auto_resolve",
          reasoning: `High confidence (${confidence}) but no tools needed`,
          tools: null,
        };
      }
    } else if (confidence >= this.config.clarifyThreshold) {
      return {
        action: "clarify",
        reasoning: `Medium confidence (${confidence}) - need clarification`,
        tools: null,
        clarificationMessage:
          "I need more information to help you better. Could you please provide more details?",
      };
    } else {
      return {
        action: "needs_human",
        reasoning: `Low confidence (${confidence}) - human review needed`,
        tools: null,
      };
    }
  }

  /**
   * Determine which tools to execute based on intent
   * @param {string} intent - Classified intent
   * @param {Object} classification - Full classification result
   * @returns {Array} - Array of tool configurations
   */
  determineTools(intent, classification) {
    const tools = [];

    // Map intents to tools
    switch (intent) {
      case "PAYMENT_ISSUE":
        tools.push({
          tool: "payment",
          action: "check_payment_status",
          params: { customer_id: "[CUSTOMER_ID]" },
        });
        break;

      case "PAYMENT_RETRY":
        tools.push({
          tool: "payment",
          action: "retry_failed_payment",
          params: { customer_id: "[CUSTOMER_ID]" },
        });
        break;

      case "BALANCE_INQUIRY":
        tools.push({
          tool: "reconciliation",
          action: "check_balance",
          params: { customer_id: "[CUSTOMER_ID]" },
        });
        break;

      case "OTP_REQUEST":
        tools.push({
          tool: "otp",
          action: "generate_otp",
          params: { customer_id: "[CUSTOMER_ID]", phone_number: "[PHONE_1]" },
        });
        break;

      case "TRANSACTION_VERIFICATION":
        tools.push({
          tool: "reconciliation",
          action: "verify_transaction",
          params: { customer_id: "[CUSTOMER_ID]", transaction_id: "[TXN_1]" },
        });
        break;
    }

    return tools;
  }

  /**
   * Execute tools with PII restoration
   * @param {Array} toolConfigs - Tool configurations
   * @param {Object} tokens - PII token mapping
   * @param {string} requestId - Request ID
   * @param {Object} request - Original request
   * @returns {Promise<Array>} - Tool execution results
   */
  async executeTools(toolConfigs, tokens, requestId, request) {
    const results = [];

    for (const config of toolConfigs) {
      try {
        const tool = this.tools[config.tool];
        if (!tool) {
          throw new Error(`Tool not found: ${config.tool}`);
        }

        // Restore PII in parameters
        const restoredParams = this.restorePIIInParams(
          config.params,
          tokens,
          request
        );

        const context = {
          request_id: requestId,
          customer_id: request.customer_id,
          user_id: "system",
        };

        const result = await tool.execute(restoredParams, context);

        // Log tool execution
        await mongoClient.logToolExecution(requestId, {
          tool_name: config.tool,
          action: config.action,
          input: restoredParams,
          output: result,
          status: result.success ? "success" : "error",
          error: result.error || null,
          duration_ms: result.duration_ms,
        });

        results.push({
          tool: config.tool,
          action: config.action,
          success: result.success,
          result: result.result,
          error: result.error,
        });
      } catch (error) {
        console.error(
          `Tool execution error: ${config.tool}.${config.action}`,
          error
        );

        await mongoClient.logToolExecution(requestId, {
          tool_name: config.tool,
          action: config.action,
          input: config.params,
          output: null,
          status: "error",
          error: error.message,
          duration_ms: 0,
        });

        results.push({
          tool: config.tool,
          action: config.action,
          success: false,
          error: error.message,
        });
      }
    }

    return results;
  }

  /**
   * Restore PII in tool parameters
   * @param {Object} params - Tool parameters
   * @param {Object} tokens - PII token mapping
   * @param {Object} request - Original request
   * @returns {Object} - Parameters with PII restored
   */
  restorePIIInParams(params, tokens, request) {
    const restored = { ...params };

    // Replace placeholder tokens with actual values
    Object.entries(restored).forEach(([key, value]) => {
      if (typeof value === "string") {
        restored[key] = restorePII(value, tokens);
      }
    });

    // Replace special placeholders
    if (restored.customer_id === "[CUSTOMER_ID]") {
      restored.customer_id = request.customer_id;
    }

    return restored;
  }

  /**
   * Create ticket in database
   * @param {Object} request - Original request
   * @param {Object} classification - AI classification
   * @param {Object} decision - Decision result
   * @param {string} requestId - Request ID
   * @returns {Promise<Object>} - Created ticket
   */
  async createTicket(request, classification, decision, requestId) {
    let status = "resolved";

    if (decision.action === "needs_human") {
      status = "open";
    } else if (decision.action === "clarify") {
      status = "pending_clarification";
    }

    const ticketData = {
      request_id: requestId,
      customer_id: request.customer_id,
      channel: request.channel,
      language: request.lang,
      original_message: request.text,
      masked_message: request.text, // Will be updated with actual masked text
      intent: classification.intent,
      confidence: classification.confidence,
      action: decision.action,
      status: status,
      priority: this.config.sensitiveIntents.includes(classification.intent)
        ? "high"
        : "medium",
      missing_entities: decision.missingEntities || [],
      clarification_message: decision.clarificationMessage || null,
    };

    return await mongoClient.createTicket(ticketData);
  }

  /**
   * Generate user response based on decision and results
   * @param {Object} decision - Decision result
   * @param {Object} classification - AI classification
   * @param {Array} toolResults - Tool execution results
   * @param {string} language - User language
   * @returns {Promise<string>} - Response message
   */
  async generateResponse(decision, classification, toolResults, language) {
    // If clarification is needed, use the specific clarification message
    if (decision.action === "clarify" && decision.clarificationMessage) {
      return decision.clarificationMessage;
    }

    // Simple response generation - in production, use AI for better responses
    const responses = {
      auto_resolve: {
        en: "I've successfully processed your request. Is there anything else I can help you with?",
        hi: "मैंने आपका अनुरोध सफलतापूर्वक संसाधित कर दिया है। क्या मैं आपकी और किसी भी सहायता कर सकता हूं?",
        ta: "உங்கள் கோரிக்கையை வெற்றிகரமாக செயல்படுத்தியுள்ளேன். வேறு ஏதாவது உதவி தேவையா?",
        te: "మీ అభ్యర్థనను విజయవంతంగా ప్రాసెస్ చేశాను. మరేదైనా సహాయం కావాలా?",
      },
      clarify: {
        en: "I need a bit more information to help you better. Could you please provide more details?",
        hi: "मुझे आपकी बेहतर सहायता के लिए थोड़ी और जानकारी चाहिए। क्या आप कृपया अधिक विवरण दे सकते हैं?",
        ta: "உங்களுக்கு சிறந்த உதவி செய்ய இன்னும் கொஞ்சம் தகவல் தேவை. தயவுசெய்து மேலும் விவரங்களை வழங்க முடியுமா?",
        te: "మీకు మంచి సహాయం చేయడానికి మరికొంత సమాచారం అవసరం. దయచేసి మరిన్ని వివరాలను అందించగలరా?",
      },
      needs_human: {
        en: "I'm connecting you with a human agent who will be able to assist you better with this request.",
        hi: "मैं आपको एक मानव एजेंट से जोड़ रहा हूं जो इस अनुरोध के साथ आपकी बेहतर सहायता कर सकेगा।",
        ta: "இந்த கோரிக்கையுடன் உங்களுக்கு சிறந்த உதவி செய்யக்கூடிய மனித முகவருடன் உங்களை இணைக்கிறேன்.",
        te: "ఈ అభ్యర్థనతో మీకు మంచి సహాయం చేయగల మానవ ఏజెంట్‌తో మిమ్మల్ని కనెక్ట్ చేస్తున్నాను.",
      },
    };

    const lang = language && language !== "auto" ? language : "en";
    return responses[decision.action][lang] || responses[decision.action]["en"];
  }

  /**
   * Log process event
   * @param {string} requestId - Request ID
   * @param {string} step - Process step
   * @param {string} status - Step status
   * @param {Object} detail - Additional details
   */
  async logProcessEvent(requestId, step, status, detail = {}) {
    try {
      await mongoClient.appendProcessEvent(requestId, {
        step,
        status,
        detail,
      });
    } catch (error) {
      console.error("Failed to log process event:", error);
    }
  }
}

export default Orchestrator;
