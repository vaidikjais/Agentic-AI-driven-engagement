#!/usr/bin/env node

/**
 * Test Conversation Context Fix
 *
 * This script tests the conversation context fix with real API calls
 * to ensure the system properly maintains context across messages.
 */

import dotenv from "dotenv";

// Load environment variables
dotenv.config({ path: ".env.local" });

// Configuration
const API_BASE_URL = "http://localhost:3000";

/**
 * Test a conversation scenario via API
 * @param {Object} scenario - Test scenario data
 * @returns {Object} - API response
 */
async function testConversationScenario(scenario) {
  try {
    console.log(`\n🧪 Testing: ${scenario.name}`);
    console.log(`📝 Step: ${scenario.step}`);
    console.log(`👤 User: ${scenario.userName} (${scenario.userId})`);
    console.log(`💬 Message: "${scenario.message}"`);

    const response = await fetch(`${API_BASE_URL}/api/message`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        request_id: scenario.requestId,
        customer_id: scenario.userId,
        userId: scenario.userId,
        sessionId: scenario.sessionId,
        channel: "web",
        lang: scenario.lang,
        text: scenario.message,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    console.log("✅ Response received:");
    console.log(`🎯 Action: ${data.action}`);
    console.log(`🔧 Tool: ${data.tool || "None"}`);
    console.log(`📄 Message: ${data.user_message.substring(0, 150)}...`);

    return data;
  } catch (error) {
    console.error(
      `❌ Error during test scenario ${scenario.name} (Step ${scenario.step}):`,
      error
    );
    return null;
  }
}

async function testConversationContextFix() {
  console.log("🚀 Testing Conversation Context Fix with Real API Calls");
  console.log("=".repeat(60));

  const userId = "user-jyoti-sharma";
  const requestId = `context_test_${Date.now()}`;
  const sessionId = `session_${Date.now()}`; // Use same sessionId for both steps

  // Test Case 1: Payment Issue with Follow-up
  console.log("\n📋 Test Case 1: Payment Issue with Follow-up");

  // Step 1: User asks about payment issue without details
  const step1 = await testConversationScenario({
    name: "Payment Issue - Initial Query (Missing Details)",
    step: "1/2",
    message: "My payment failed.",
    userName: "Jyoti Sharma",
    userId: userId,
    lang: "en",
    requestId: requestId,
    sessionId: sessionId,
  });

  // Wait a moment for processing
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Step 2: User provides transaction ID and amount in response to clarification
  const step2 = await testConversationScenario({
    name: "Payment Issue - Follow-up Response (Providing Details)",
    step: "2/2",
    message: "TXN123456 and ₹1500",
    userName: "Jyoti Sharma",
    userId: userId,
    lang: "en",
    requestId: requestId,
    sessionId: sessionId,
  });

  // Test Case 2: OTP Issue with Follow-up
  console.log("\n📋 Test Case 2: OTP Issue with Follow-up");

  const userId2 = "user-priya-singh";
  const requestId2 = `context_test_otp_${Date.now()}`;
  const sessionId2 = `session_otp_${Date.now()}`; // Use same sessionId for both OTP steps

  // Step 3: User asks about OTP issue without phone number
  const step3 = await testConversationScenario({
    name: "OTP Issue - Initial Query (Missing Phone)",
    step: "1/2",
    message: "I didn't get the OTP.",
    userName: "Priya Singh",
    userId: userId2,
    lang: "ta",
    requestId: requestId2,
    sessionId: sessionId2,
  });

  // Wait a moment for processing
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Step 4: User provides phone number in response to clarification
  const step4 = await testConversationScenario({
    name: "OTP Issue - Follow-up Response (Providing Phone)",
    step: "2/2",
    message: "My phone number is 9876543210.",
    userName: "Priya Singh",
    userId: userId2,
    lang: "ta",
    requestId: requestId2,
    sessionId: sessionId2,
  });

  // Results Summary
  console.log("\n🎉 Conversation context fix test completed!");
  console.log("\n📊 Results Summary:");
  console.log("=".repeat(40));

  console.log(
    `✅ Payment Issue Follow-up: ${
      step2?.action === "auto_resolve" ? "PASS" : "FAIL"
    } (Expected: auto_resolve, Got: ${step2?.action})`
  );

  console.log(
    `✅ OTP Issue Follow-up: ${
      step4?.action === "auto_resolve" ? "PASS" : "FAIL"
    } (Expected: auto_resolve, Got: ${step4?.action})`
  );

  // Check if context is being maintained
  const paymentContextMaintained =
    step2?.user_message?.toLowerCase().includes("thank you") ||
    step2?.user_message?.toLowerCase().includes("received") ||
    step2?.user_message?.toLowerCase().includes("proceeding");

  const otpContextMaintained =
    step4?.user_message?.toLowerCase().includes("thank you") ||
    step4?.user_message?.toLowerCase().includes("received") ||
    step4?.user_message?.toLowerCase().includes("sending");

  console.log(`\n🧠 Context Maintenance Check:`);
  console.log(
    `✅ Payment Context: ${paymentContextMaintained ? "MAINTAINED" : "LOST"}`
  );
  console.log(
    `✅ OTP Context: ${otpContextMaintained ? "MAINTAINED" : "LOST"}`
  );

  if (
    step2?.action === "auto_resolve" &&
    step4?.action === "auto_resolve" &&
    paymentContextMaintained &&
    otpContextMaintained
  ) {
    console.log("\n🎉 SUCCESS: Conversation context fix is working correctly!");
  } else {
    console.log("\n❌ ISSUE: Conversation context fix needs more work.");
    console.log(
      "The system is not properly maintaining context across messages."
    );
  }
}

// Run the test
testConversationContextFix().catch(console.error);
