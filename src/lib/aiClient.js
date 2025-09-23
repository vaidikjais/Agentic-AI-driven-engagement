/**
 * AI Client for TVS Credit Agentic Ticketing
 *
 * Provider-agnostic adapter supporting OpenAI, Gemini, and mock mode.
 * Handles translation and classification tasks.
 */

import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { containsPII } from "./piiMask.js";
import {
  getClassificationPrompt,
  validateClassificationResult,
} from "../prompts/classify.js";
import env from "../env.mjs";

class AIClient {
  constructor() {
    this.openai = null;
    this.gemini = null;
    this.mockMode = env.MOCK_MODE === "true";

    this.initializeClients();
  }

  initializeClients() {
    if (this.mockMode) {
      console.log("🤖 AI Client running in MOCK mode");
      return;
    }

    // Initialize OpenAI
    if (
      env.OPENAI_API_KEY &&
      env.OPENAI_API_KEY !== "sk-your-openai-api-key-here"
    ) {
      this.openai = new OpenAI({
        apiKey: env.OPENAI_API_KEY,
      });
      console.log("✅ OpenAI client initialized");
    }

    // Initialize Gemini
    if (
      env.GEMINI_API_KEY &&
      env.GEMINI_API_KEY !== "your-gemini-api-key-here"
    ) {
      this.gemini = new GoogleGenerativeAI(env.GEMINI_API_KEY);
      console.log("✅ Gemini client initialized");
    }

    if (!this.openai && !this.gemini) {
      console.warn(
        "⚠️ No valid AI providers configured. Falling back to mock mode."
      );
      this.mockMode = true;
    }
  }

  /**
   * Translate text to English
   * @param {string} text - Text to translate
   * @param {string} sourceLang - Source language code
   * @returns {Promise<string>} - Translated text
   */
  async translateToEnglish(text, sourceLang = "auto") {
    if (this.mockMode) {
      return this.mockTranslate(text, sourceLang);
    }

    // PII Safety Guard - abort if unmasked PII detected
    if (containsPII(text)) {
      console.warn("🚨 PII detected in translation input - aborting LLM call");
      throw new Error("PII detected in text - cannot send to external LLM");
    }

    try {
      // Try OpenAI first
      if (this.openai) {
        const result = await this.translateWithOpenAI(text, sourceLang);
        console.log("✅ Translation completed with OpenAI");
        return result;
      }

      // Fallback to Gemini
      if (this.gemini) {
        const result = await this.translateWithGemini(text, sourceLang);
        console.log("✅ Translation completed with Gemini");
        return result;
      }

      throw new Error("No AI provider available");
    } catch (error) {
      console.error("Translation error:", error);
      // If API call fails, switch to mock mode for this session
      if (!this.mockMode) {
        console.log("🔄 Switching to mock mode due to API failure");
        this.mockMode = true;
      }
      // Fallback to mock translation
      return this.mockTranslate(text, sourceLang);
    }
  }

  /**
   * Translate text to user's preferred language
   * @param {string} text - Text to translate
   * @param {string} targetLang - Target language (hi, ta, en)
   * @returns {Promise<string>} - Translated text
   */
  async translateToUserLanguage(text, targetLang = "en") {
    if (targetLang === "en") {
      return text; // No translation needed for English
    }

    if (this.mockMode) {
      return this.mockTranslateToUserLanguage(text, targetLang);
    }

    // PII Safety Guard - abort if unmasked PII detected
    if (containsPII(text)) {
      console.warn("🚨 PII detected in translation input - aborting LLM call");
      throw new Error("PII detected in text - cannot send to external LLM");
    }

    try {
      // Try OpenAI first
      if (this.openai) {
        const result = await this.translateWithOpenAI(text, "en", targetLang);
        console.log(`✅ Translation to ${targetLang} completed with OpenAI`);
        return result;
      }

      // Fallback to Gemini
      if (this.gemini) {
        const result = await this.translateWithGemini(text, "en", targetLang);
        console.log(`✅ Translation to ${targetLang} completed with Gemini`);
        return result;
      }

      throw new Error("No AI provider available");
    } catch (error) {
      console.error("Translation error:", error);
      // If API call fails, switch to mock mode for this session
      if (!this.mockMode) {
        console.log("🔄 Switching to mock mode due to API failure");
        this.mockMode = true;
      }
      // Fallback to mock translation
      return this.mockTranslateToUserLanguage(text, targetLang);
    }
  }

  /**
   * Classify user intent using RAG context
   * @param {string} maskedText - PII-masked user message
   * @param {Array} ragContext - RAG retrieval results
   * @returns {Promise<Object>} - Classification result
   */
  async classifyIntent(maskedText, ragContext = []) {
    if (this.mockMode) {
      return this.mockClassifyIntent(maskedText, ragContext);
    }

    // PII Safety Guard - abort if unmasked PII detected
    if (containsPII(maskedText)) {
      console.warn(
        "🚨 PII detected in classification input - aborting LLM call"
      );
      throw new Error("PII detected in text - cannot send to external LLM");
    }

    try {
      // Try OpenAI first
      if (this.openai) {
        const result = await this.classifyWithOpenAI(maskedText, ragContext);
        console.log("✅ Intent classification completed with OpenAI");
        return result;
      }

      // Fallback to Gemini
      if (this.gemini) {
        const result = await this.classifyWithGemini(maskedText, ragContext);
        console.log("✅ Intent classification completed with Gemini");
        return result;
      }

      throw new Error("No AI provider available");
    } catch (error) {
      console.error("Classification error:", error);
      // If API call fails, switch to mock mode for this session
      if (!this.mockMode) {
        console.log("🔄 Switching to mock mode due to API failure");
        this.mockMode = true;
      }
      // Fallback to mock classification
      return this.mockClassifyIntent(maskedText, ragContext);
    }
  }

  /**
   * Classify intent using structured prompt with few-shot examples
   * @param {string} maskedText - Text with PII masked
   * @param {string} prompt - Classification prompt (optional, uses default if not provided)
   * @returns {Object} - Classification result with intent, confidence, entities, missing, summary
   */
  async classifyWithPrompt(maskedText, prompt = null) {
    // PII Safety Guard
    if (containsPII(maskedText)) {
      throw new Error("PII detected in text - cannot send to external LLM");
    }

    if (this.mockMode) {
      return this.mockClassifyWithPrompt(maskedText);
    }

    try {
      // Use provided prompt or default classification prompt
      const classificationPrompt =
        prompt || getClassificationPrompt(maskedText);

      if (this.openai) {
        return await this.classifyWithPromptOpenAI(classificationPrompt);
      } else if (this.gemini) {
        return await this.classifyWithPromptGemini(classificationPrompt);
      } else {
        throw new Error("No AI provider available");
      }
    } catch (error) {
      console.error("Classification with prompt failed:", error);
      if (!this.mockMode) {
        console.log("🔄 Switching to mock mode due to API failure");
        this.mockMode = true;
      }
      // Fallback to mock classification
      return this.mockClassifyWithPrompt(maskedText);
    }
  }

  // OpenAI Implementation
  async translateWithOpenAI(text, sourceLang, targetLang = "en") {
    const targetLanguageName = this.getLanguageName(targetLang);
    const systemPrompt = `You are a professional translator. Translate the following text to ${targetLanguageName}. 
    Preserve any placeholder tokens like [TXN_1], [AMOUNT_1], [PHONE_1] exactly as they are.
    Source language: ${sourceLang}
    Target language: ${targetLang}`;

    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: text },
      ],
      temperature: 0.1,
    });

    return response.choices[0].message.content.trim();
  }

  async classifyWithOpenAI(maskedText, ragContext) {
    const ragSnippets = ragContext
      .map(
        (ctx) =>
          `Doc: ${ctx.title}\nContent: ${ctx.snippet}\nScore: ${ctx.score}`
      )
      .join("\n\n");

    const systemPrompt = `You are a customer service AI for TVS Credit. Classify the user's intent based on the message and relevant documentation.

CHAIN OF THOUGHT REASONING:
1. First, identify key words and phrases in the user message
2. Match against known intent patterns
3. Consider the context from relevant documentation
4. Determine the appropriate action based on intent sensitivity

FEW-SHOT EXAMPLES:

Example 1:
User: "I didn't receive OTP"
Analysis: Key words - "didn't receive", "OTP"
Intent: OTP_NOT_RECEIVED
Action: auto_resolve (can resend OTP automatically)
Response: {"intent": "OTP_NOT_RECEIVED", "confidence": 0.95, "entities": ["PHONE"], "recommended_action": "auto_resolve", "explanation": "Customer didn't receive OTP - can be resolved by resending"}

Example 2:
User: "I want to change my EMI amount"
Analysis: Key words - "change", "EMI amount"
Intent: EMI_CHANGE
Action: needs_human (sensitive financial decision)
Response: {"intent": "EMI_CHANGE", "confidence": 0.9, "entities": [], "recommended_action": "needs_human", "explanation": "EMI change requires human review and approval"}

Example 3:
User: "My payment failed for TXN123456"
Analysis: Key words - "payment failed", "TXN123456"
Intent: PAYMENT_ISSUE
Action: auto_resolve (can retry payment with transaction ID)
Response: {"intent": "PAYMENT_ISSUE", "confidence": 0.9, "entities": ["TXN"], "recommended_action": "auto_resolve", "explanation": "Payment failure with transaction ID - can retry automatically"}

Example 4:
User: "I need help with something"
Analysis: Key words - "help", "something" (vague)
Intent: GENERAL_INQUIRY
Action: clarify (need more specific information)
Response: {"intent": "GENERAL_INQUIRY", "confidence": 0.7, "entities": [], "recommended_action": "clarify", "explanation": "General inquiry - need more specific information"}

INTENT MAPPING:
- OTP issues (not received, expired, problem) → OTP_NOT_RECEIVED/OTP_ISSUE
- EMI changes (amount, tenure, modification) → EMI_CHANGE
- Payment failures (failed, error, retry) → PAYMENT_ISSUE
- Balance inquiries (balance, amount, outstanding) → BALANCE_INQUIRY
- Transaction status (status, verification) → TRANSACTION_VERIFICATION
- Refund requests (refund, return, money back) → REFUND_REQUEST
- Fee waivers (waive, remove charges) → WAIVER_REQUEST
- General questions (help, support, information) → GENERAL_INQUIRY

SENSITIVE INTENTS (always needs_human):
- WAIVER_REQUEST, EMI_CHANGE, REFUND_REQUEST

AUTO-RESOLVE INTENTS:
- OTP_NOT_RECEIVED, OTP_ISSUE, PAYMENT_ISSUE (with transaction ID), BALANCE_INQUIRY

Respond with valid JSON only:
{
  "intent": "string",
  "confidence": 0.0-1.0,
  "entities": ["entity1", "entity2"],
  "recommended_action": "auto_resolve|needs_human|clarify",
  "explanation": "Brief explanation of the decision"
}`;

    const userPrompt = `User message: "${maskedText}"

Relevant documentation:
${ragSnippets}

Classify this request using chain of thought reasoning:`;

    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.1,
      max_tokens: 800,
    });

    const content = response.choices[0].message.content.trim();
    try {
      return JSON.parse(content);
    } catch (parseError) {
      console.error(
        "Failed to parse OpenAI classification response:",
        parseError
      );
      throw new Error("Invalid JSON response from OpenAI");
    }
  }

  // Gemini Implementation
  async translateWithGemini(text, sourceLang, targetLang = "en") {
    const model = this.gemini.getGenerativeModel({ model: "gemini-1.5-flash" });
    const targetLanguageName = this.getLanguageName(targetLang);

    const prompt = `Translate the following text to ${targetLanguageName}. Preserve any placeholder tokens like [TXN_1], [AMOUNT_1], [PHONE_1] exactly as they are.
Source language: ${sourceLang}
Target language: ${targetLang}
Text: ${text}`;

    const result = await model.generateContent(prompt);
    return result.response.text().trim();
  }

  async classifyWithGemini(maskedText, ragContext) {
    const model = this.gemini.getGenerativeModel({ model: "gemini-1.5-flash" });

    const ragSnippets = ragContext
      .map(
        (ctx) =>
          `Doc: ${ctx.title}\nContent: ${ctx.snippet}\nScore: ${ctx.score}`
      )
      .join("\n\n");

    const prompt = `You are a customer service AI for TVS Credit. Classify the user's intent.

User message: "${maskedText}"

Relevant documentation:
${ragSnippets}

Respond with valid JSON only:
{
  "intent": "string",
  "confidence": 0.0-1.0,
  "entities": ["entity1", "entity2"],
  "recommended_action": "auto_resolve|needs_human|clarify",
  "explanation": "Brief explanation"
}`;

    const result = await model.generateContent(prompt);
    const content = result.response.text().trim();
    try {
      return JSON.parse(content);
    } catch (parseError) {
      console.error(
        "Failed to parse Gemini classification response:",
        parseError
      );
      throw new Error("Invalid JSON response from Gemini");
    }
  }

  // Mock Implementations
  mockTranslate(text, sourceLang) {
    // In mock mode, return the same text (assuming it's already in English or masked)
    return text;
  }

  mockTranslateToUserLanguage(text, targetLang) {
    // Mock translation to user language
    if (targetLang === "hi") {
      return `[Hindi] ${text}`;
    } else if (targetLang === "ta") {
      return `[Tamil] ${text}`;
    }
    return text; // Return as-is for English
  }

  getLanguageName(langCode) {
    const languageNames = {
      en: "English",
      hi: "Hindi",
      ta: "Tamil",
      te: "Telugu",
    };
    return languageNames[langCode] || "English";
  }

  mockClassifyIntent(maskedText, ragContext) {
    // Mock classification based on keywords
    const text = maskedText.toLowerCase();

    let intent = "GENERAL_INQUIRY";
    let confidence = 0.7;
    let recommendedAction = "auto_resolve";
    let explanation = "Mock classification based on keywords";

    if (text.includes("payment") || text.includes("emi")) {
      intent = "PAYMENT_ISSUE";
      confidence = 0.8;
    } else if (text.includes("refund")) {
      intent = "REFUND";
      confidence = 0.9;
      recommendedAction = "needs_human";
      explanation = "Refund requests require human review";
    } else if (text.includes("waiver")) {
      intent = "WAIVER_REQUEST";
      confidence = 0.9;
      recommendedAction = "needs_human";
      explanation = "Waiver requests require human review";
    } else if (text.includes("change") && text.includes("emi")) {
      intent = "EMI_CHANGE";
      confidence = 0.9;
      recommendedAction = "needs_human";
      explanation = "EMI changes require human review";
    }

    return {
      intent,
      confidence,
      entities: ["customer", "tvs_credit"],
      recommended_action: recommendedAction,
      explanation,
    };
  }

  /**
   * Mock classification with prompt structure
   * @param {string} maskedText - Text with PII masked
   * @returns {Object} - Classification result
   */
  mockClassifyWithPrompt(maskedText) {
    const text = maskedText.toLowerCase();

    let intent = "GENERAL_INQUIRY";
    let confidence = 0.7;
    let entities = [];
    let missing = [];
    let summary = "Mock classification based on keywords";

    // Extract entities from masked text
    if (/\b\[TXN_\d+\]\b/i.test(maskedText)) entities.push("TXN");
    if (/\b\[AMOUNT_\d+\]\b/i.test(maskedText)) entities.push("AMOUNT");
    if (/\b\[PHONE_\d+\]\b/i.test(maskedText)) entities.push("PHONE");

    // Determine intent and missing entities
    if (text.includes("payment") || text.includes("emi")) {
      intent = "PAYMENT_ISSUE";
      confidence = 0.8;
      summary = "EMI payment issue reported";
      if (!entities.includes("TXN")) missing.push("TXN");
      if (!entities.includes("AMOUNT")) missing.push("AMOUNT");
    } else if (text.includes("otp")) {
      intent = "OTP_ISSUE";
      confidence = 0.8;
      summary = "OTP related issue reported";
      if (!entities.includes("PHONE")) missing.push("PHONE");
    } else if (text.includes("refund")) {
      intent = "REFUND_REQUEST";
      confidence = 0.8;
      summary = "Refund request submitted";
      if (!entities.includes("TXN")) missing.push("TXN");
      if (!entities.includes("AMOUNT")) missing.push("AMOUNT");
    } else if (text.includes("balance")) {
      intent = "BALANCE_INQUIRY";
      confidence = 0.8;
      summary = "Account balance inquiry";
    } else if (text.includes("wrong") || text.includes("mismatch")) {
      intent = "EMI_MISMATCH";
      confidence = 0.8;
      summary = "EMI amount mismatch reported";
      if (!entities.includes("TXN")) missing.push("TXN");
      if (!entities.includes("AMOUNT")) missing.push("AMOUNT");
    }

    return {
      intent,
      confidence,
      entities,
      missing,
      summary,
    };
  }

  /**
   * OpenAI implementation for classification with prompt
   * @param {string} prompt - Complete classification prompt
   * @returns {Object} - Classification result
   */
  async classifyWithPromptOpenAI(prompt) {
    const response = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
    });

    const content = response.choices[0].message.content.trim();
    try {
      const result = JSON.parse(content);
      if (validateClassificationResult(result)) {
        return result;
      } else {
        throw new Error("Invalid classification result format");
      }
    } catch (parseError) {
      console.error(
        "Failed to parse OpenAI classification response:",
        parseError
      );
      throw new Error("Invalid JSON response from OpenAI");
    }
  }

  /**
   * Gemini implementation for classification with prompt
   * @param {string} prompt - Complete classification prompt
   * @returns {Object} - Classification result
   */
  async classifyWithPromptGemini(prompt) {
    const model = this.gemini.getGenerativeModel({ model: "gemini-1.5-flash" });

    const result = await model.generateContent(prompt);
    const content = result.response.text().trim();

    try {
      const parsed = JSON.parse(content);
      if (validateClassificationResult(parsed)) {
        return parsed;
      } else {
        throw new Error("Invalid classification result format");
      }
    } catch (parseError) {
      console.error(
        "Failed to parse Gemini classification response:",
        parseError
      );
      throw new Error("Invalid JSON response from Gemini");
    }
  }

  /**
   * Generate response with context block
   * @param {Object} options - Generation options
   * @param {string} options.systemPrompt - System prompt
   * @param {string} options.contextBlock - Context block to include
   * @param {string} options.userMessage - User message
   * @param {number} options.maxTokens - Maximum tokens
   * @returns {Object} - Generation result
   */
  async generate({
    systemPrompt,
    contextBlock = "",
    userMessage,
    maxTokens = 800,
    conversationHistory = [],
  }) {
    if (this.mockMode) {
      return this.mockGenerate({ systemPrompt, contextBlock, userMessage });
    }

    // PII Safety Guard
    if (containsPII(userMessage) || containsPII(contextBlock)) {
      console.warn("🚨 PII detected in generation input - aborting LLM call");
      throw new Error("PII detected in text - cannot send to external LLM");
    }

    // Enhanced system prompt with few-shot examples
    const enhancedSystemPrompt = `${systemPrompt}

FEW-SHOT RESPONSE EXAMPLES:

Example 1 - OTP Issue:
User: "I didn't receive OTP"
Context: Customer U1001, phone +919876543210
Response: "Hello! I understand you didn't receive the OTP. I've generated a new OTP and sent it to your registered mobile number +919876543210. The OTP is valid for 5 minutes. Please check your SMS and try again. If you still don't receive it, please let me know."

Example 2 - EMI Change:
User: "I want to change my EMI amount"
Context: Customer requesting EMI modification
Response: "I understand you'd like to change your EMI amount. To process this request, I'll need some additional information: 1) Your current EMI amount, 2) The new EMI amount you prefer, 3) Reason for the change, 4) Supporting documents (salary slip, bank statement, or medical certificate if applicable). Please provide these details so I can escalate your request to our credit team for review."

Example 3 - Payment Failed:
User: "My payment failed for TXN123456"
Context: Payment failure with transaction ID
Response: "I see your payment for transaction TXN123456 failed. Let me check the status and retry the payment for you. I've initiated a retry and the payment should be processed shortly. You'll receive an SMS confirmation once it's successful. If it fails again, please let me know."

Example 4 - General Inquiry:
User: "I need help with something"
Context: General inquiry
Response: "I'm here to help! However, I need a bit more information to assist you better. Could you please tell me specifically what you need help with? For example, are you having issues with payments, OTP, EMI, or something else? Once you provide more details, I'll be able to guide you through the solution."

Example 5 - Missing Information:
User: "My payment failed"
Context: Payment issue without transaction details
Response: "I understand your payment failed and I'd like to help you resolve this. To assist you better, I need a bit more information. Could you please provide your transaction ID and the amount? For example, you can say 'My transaction ID is TXN123456 and the amount is ₹1500'. Once I have these details, I can check the status and help you retry the payment."

Example 6 - OTP Issue:
User: "I didn't receive OTP"
Context: OTP issue without phone number
Response: "I understand you didn't receive the OTP. To send you a new one, I need your registered mobile number. Could you please provide your phone number? For example, you can say 'My phone number is 9876543210'. Once you provide this, I'll immediately generate and send a new OTP to your number."

RESPONSE GUIDELINES:
- Always use the customer's actual name when available
- Be empathetic and understanding
- Ask specific questions when information is missing
- Provide examples of what information you need
- For OTP issues: Ask for phone number if not provided, then resend OTP
- For payment issues: Ask for transaction ID and amount if missing
- For EMI changes: Ask for required details (current amount, new amount, reason, documents)
- For general queries: Ask what specific help they need
- Keep responses conversational and helpful
- Always end with a clear next step or confirmation
- Use emojis sparingly to make responses more friendly
- Show that you're actively trying to help them

IMPORTANT: Use the conversation context to understand what the customer is asking for and what information was previously requested. If the customer provided information you previously requested, acknowledge that you received their information and proceed with the resolution or next step.`;

    // Build messages array with proper conversation history
    const messages = [{ role: "system", content: enhancedSystemPrompt }];

    // Add conversation history if available
    if (conversationHistory && conversationHistory.length > 0) {
      // Add each message from conversation history
      conversationHistory.forEach((msg) => {
        if (msg.role === "user" || msg.role === "assistant") {
          messages.push({
            role: msg.role === "assistant" ? "assistant" : "user",
            content: msg.text_masked || msg.content || msg.text,
          });
        }
      });
    }

    // Always add context block if available (contains memories and conversation summary)
    if (contextBlock) {
      messages.push({
        role: "system",
        content: "CONVERSATION CONTEXT:\n" + contextBlock,
      });
    }

    // Add current user message
    messages.push({ role: "user", content: userMessage });

    try {
      // Try OpenAI first
      if (this.openai) {
        const resp = await this.openai.chat.completions.create({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          messages,
          max_tokens: maxTokens,
          temperature: 0.1,
        });
        return { text: resp.choices[0].message.content, meta: resp };
      }

      // Fallback to Gemini
      if (this.gemini) {
        const model = this.gemini.getGenerativeModel({
          model: "gemini-1.5-flash",
        });
        const prompt = messages
          .map((m) => `${m.role}: ${m.content}`)
          .join("\n\n");
        const result = await model.generateContent(prompt);
        return { text: result.response.text(), meta: result };
      }

      throw new Error("No AI provider available");
    } catch (error) {
      console.error("Generation error:", error);
      // If API call fails, switch to mock mode for this session
      if (!this.mockMode) {
        console.log("🔄 Switching to mock mode due to API failure");
        this.mockMode = true;
      }
      // Fallback to mock generation
      return this.mockGenerate({ systemPrompt, contextBlock, userMessage });
    }
  }

  /**
   * Mock generation for development/testing
   * @param {Object} options - Generation options
   * @returns {Object} - Mock generation result
   */
  mockGenerate({ systemPrompt, contextBlock, userMessage }) {
    const hasContext = contextBlock && contextBlock.trim().length > 0;
    const contextInfo = hasContext ? " (with context)" : "";

    return {
      text: `Mock response for: "${userMessage}"${contextInfo}. This is a simulated response for testing purposes.`,
      meta: { mock: true, hasContext },
    };
  }
}

export default AIClient;
