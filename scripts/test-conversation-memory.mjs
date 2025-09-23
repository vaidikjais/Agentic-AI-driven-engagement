#!/usr/bin/env node

/**
 * Test script to verify conversation memory and context awareness
 * This script tests the complete flow of conversation memory
 */

import "../src/env.mjs";
import { appendMessage, fetchRecentMessages } from "../src/lib/conversationClient.mjs";
import { buildContextBlock } from "../src/lib/contextBuilder.mjs";
import { maskPII } from "../src/lib/piiMask.js";
import { hashText } from "../src/lib/conversationClient.mjs";

async function testConversationMemory() {
  console.log("🧪 Testing Conversation Memory System");
  console.log("=====================================");

  const testUserId = "test-user-001";
  const testSessionId = "test-session-001";

  try {
    // Test 1: Store user message
    console.log("\n1. Storing user message...");
    const userMessage = "My payment failed for TXN123456 ₹1500";
    const { maskedText: maskedUserMessage, tokens } = maskPII(userMessage);
    const userMessageHash = hashText(userMessage);

    await appendMessage({
      userId: testUserId,
      sessionId: testSessionId,
      role: "user",
      textMasked: maskedUserMessage,
      textHash: userMessageHash,
    });
    console.log("✅ User message stored:", maskedUserMessage);

    // Test 2: Store assistant response
    console.log("\n2. Storing assistant response...");
    const assistantMessage = "I understand your payment failed. I need your transaction ID and amount to help you retry the payment.";
    const { maskedText: maskedAssistantMessage } = maskPII(assistantMessage);
    const assistantMessageHash = hashText(assistantMessage);

    await appendMessage({
      userId: testUserId,
      sessionId: testSessionId,
      role: "assistant",
      textMasked: maskedAssistantMessage,
      textHash: assistantMessageHash,
    });
    console.log("✅ Assistant message stored:", maskedAssistantMessage);

    // Test 3: Store follow-up user message
    console.log("\n3. Storing follow-up user message...");
    const followUpMessage = "TXN123456 and ₹1500";
    const { maskedText: maskedFollowUpMessage } = maskPII(followUpMessage);
    const followUpMessageHash = hashText(followUpMessage);

    await appendMessage({
      userId: testUserId,
      sessionId: testSessionId,
      role: "user",
      textMasked: maskedFollowUpMessage,
      textHash: followUpMessageHash,
    });
    console.log("✅ Follow-up message stored:", maskedFollowUpMessage);

    // Test 4: Fetch conversation history
    console.log("\n4. Fetching conversation history...");
    const recentMessages = await fetchRecentMessages({
      userId: testUserId,
      sessionId: testSessionId,
      limit: 10,
      withinMinutes: 120,
    });

    console.log("✅ Retrieved messages:", recentMessages.length);
    recentMessages.forEach((msg, index) => {
      console.log(`   ${index + 1}. ${msg.role}: ${msg.text_masked}`);
    });

    // Test 5: Build context block
    console.log("\n5. Building context block...");
    const contextBlock = await buildContextBlock({
      recentMsgs: recentMessages,
      memories: [],
      maxRaw: 10,
    });

    console.log("✅ Context block built:");
    console.log("---");
    console.log(contextBlock);
    console.log("---");

    // Test 6: Verify context contains both user and assistant messages
    console.log("\n6. Verifying context content...");
    const hasUserMessage = contextBlock.includes("user:");
    const hasAssistantMessage = contextBlock.includes("assistant:");
    const hasFollowUp = contextBlock.includes("[TXN_1] and [AMOUNT_2]");

    console.log(`✅ Contains user message: ${hasUserMessage}`);
    console.log(`✅ Contains assistant message: ${hasAssistantMessage}`);
    console.log(`✅ Contains follow-up message: ${hasFollowUp}`);

    if (hasUserMessage && hasAssistantMessage && hasFollowUp) {
      console.log("\n🎉 All tests passed! Conversation memory is working correctly.");
    } else {
      console.log("\n❌ Some tests failed. Check the implementation.");
    }

  } catch (error) {
    console.error("❌ Test failed:", error);
    process.exit(1);
  }
}

// Run the test
if (import.meta.url === `file://${process.argv[1]}`) {
  testConversationMemory();
}

export { testConversationMemory };
