#!/usr/bin/env node

/**
 * Test script to verify context-aware chat functionality
 * This script tests the complete flow of context-aware conversations
 */

import "../src/env.mjs";
import DemoOrchestrator from "../src/lib/orchestrator.mjs";

async function testContextAwareChat() {
  console.log("🧪 Testing Context-Aware Chat System");
  console.log("====================================");

  const orchestrator = new DemoOrchestrator();
  const testUserId = "test-user-002";
  const testSessionId = "test-session-002";

  try {
    // Test 1: Initial message - Payment issue without details
    console.log("\n1. Testing initial message (payment issue without details)...");
    const initialRequest = {
      request_id: "test-req-001",
      userId: testUserId,
      sessionId: testSessionId,
      channel: "web",
      lang: "en",
      text: "My payment failed",
    };

    const initialResponse = await orchestrator.processMessage(initialRequest);
    console.log("✅ Initial response:", initialResponse.user_message);
    console.log("   Action:", initialResponse.action);
    console.log("   Session ID:", initialResponse.session_id);

    // Test 2: Follow-up message - User provides transaction details
    console.log("\n2. Testing follow-up message (user provides transaction details)...");
    const followUpRequest = {
      request_id: "test-req-002",
      userId: testUserId,
      sessionId: testSessionId, // Same session ID
      channel: "web",
      lang: "en",
      text: "TXN123456 and ₹1500",
    };

    const followUpResponse = await orchestrator.processMessage(followUpRequest);
    console.log("✅ Follow-up response:", followUpResponse.user_message);
    console.log("   Action:", followUpResponse.action);
    console.log("   Session ID:", followUpResponse.session_id);

    // Test 3: Verify context awareness
    console.log("\n3. Verifying context awareness...");
    const isContextAware = followUpResponse.user_message.toLowerCase().includes("thank you") ||
                          followUpResponse.user_message.toLowerCase().includes("received") ||
                          followUpResponse.user_message.toLowerCase().includes("proceed") ||
                          followUpResponse.user_message.toLowerCase().includes("retry");

    if (isContextAware) {
      console.log("✅ Context awareness working - Response acknowledges previous interaction");
    } else {
      console.log("❌ Context awareness not working - Response doesn't acknowledge previous interaction");
      console.log("   Response:", followUpResponse.user_message);
    }

    // Test 4: Test OTP scenario
    console.log("\n4. Testing OTP scenario...");
    const otpRequest = {
      request_id: "test-req-003",
      userId: testUserId,
      sessionId: testSessionId,
      channel: "web",
      lang: "en",
      text: "I didn't receive OTP",
    };

    const otpResponse = await orchestrator.processMessage(otpRequest);
    console.log("✅ OTP response:", otpResponse.user_message);
    console.log("   Action:", otpResponse.action);

    // Test 5: OTP follow-up with phone number
    console.log("\n5. Testing OTP follow-up (user provides phone number)...");
    const otpFollowUpRequest = {
      request_id: "test-req-004",
      userId: testUserId,
      sessionId: testSessionId,
      channel: "web",
      lang: "en",
      text: "My phone number is 9876543210",
    };

    const otpFollowUpResponse = await orchestrator.processMessage(otpFollowUpRequest);
    console.log("✅ OTP follow-up response:", otpFollowUpResponse.user_message);
    console.log("   Action:", otpFollowUpResponse.action);

    // Test 6: Verify OTP context awareness
    console.log("\n6. Verifying OTP context awareness...");
    const isOTPContextAware = otpFollowUpResponse.user_message.toLowerCase().includes("otp") ||
                             otpFollowUpResponse.user_message.toLowerCase().includes("sent") ||
                             otpFollowUpResponse.user_message.toLowerCase().includes("generate");

    if (isOTPContextAware) {
      console.log("✅ OTP context awareness working - Response handles OTP follow-up correctly");
    } else {
      console.log("❌ OTP context awareness not working - Response doesn't handle OTP follow-up correctly");
      console.log("   Response:", otpFollowUpResponse.user_message);
    }

    console.log("\n🎉 Context-aware chat test completed!");

  } catch (error) {
    console.error("❌ Test failed:", error);
    process.exit(1);
  }
}

// Run the test
if (import.meta.url === `file://${process.argv[1]}`) {
  testContextAwareChat();
}

export { testContextAwareChat };
