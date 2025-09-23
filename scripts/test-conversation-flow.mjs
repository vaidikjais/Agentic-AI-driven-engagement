#!/usr/bin/env node

/**
 * Test Complete Conversation Flow
 *
 * This script tests the complete conversation flow to ensure the system
 * properly handles follow-up responses and makes the right decisions.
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
        channel: "web",
        lang: scenario.language || "en",
        text: scenario.message,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const result = await response.json();
    console.log(`✅ Response: ${result.action}`);
    console.log(`🔧 Tool: ${result.tool || "None"}`);
    console.log(`📄 Message: ${result.user_message.substring(0, 100)}...`);

    return result;
  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
    return null;
  }
}

/**
 * Test conversation scenarios
 */
async function testConversationFlow() {
  console.log("🚀 Testing Complete Conversation Flow\n");

  // Test Case 1: Payment Issue with Follow-up
  console.log("=" * 60);
  console.log("TEST CASE 1: Payment Issue with Follow-up");
  console.log("=" * 60);

  // Step 1: User reports payment issue without details
  const step1 = await testConversationScenario({
    name: "Payment Issue - Initial Report",
    step: "1. User reports payment issue",
    userName: "Jyoti Sharma",
    userId: "demo-user-002",
    requestId: "req-conversation-test-001",
    language: "en",
    message: "My payment failed",
  });

  if (!step1) {
    console.log("❌ Step 1 failed, skipping remaining steps");
    return;
  }

  // Wait a moment for processing
  await new Promise((resolve) => setTimeout(resolve, 1000));

  // Step 2: User provides transaction details
  const step2 = await testConversationScenario({
    name: "Payment Issue - Provide Details",
    step: "2. User provides transaction details",
    userName: "Jyoti Sharma",
    userId: "demo-user-002",
    requestId: "req-conversation-test-002",
    language: "en",
    message: "TXN123456 and ₹1500",
  });

  if (!step2) {
    console.log("❌ Step 2 failed");
    return;
  }

  // Test Case 2: OTP Issue with Follow-up
  console.log("\n" + "=" * 60);
  console.log("TEST CASE 2: OTP Issue with Follow-up");
  console.log("=" * 60);

  // Step 1: User reports OTP issue
  const step3 = await testConversationScenario({
    name: "OTP Issue - Initial Report",
    step: "1. User reports OTP issue",
    userName: "Ramesh Kumar",
    userId: "demo-user-001",
    requestId: "req-conversation-test-003",
    language: "hi",
    message: "OTP नहीं आया",
  });

  if (!step3) {
    console.log("❌ Step 3 failed, skipping remaining steps");
    return;
  }

  // Wait a moment for processing
  await new Promise((resolve) => setTimeout(resolve, 1000));

  // Step 2: User provides phone number
  const step4 = await testConversationScenario({
    name: "OTP Issue - Provide Phone",
    step: "2. User provides phone number",
    userName: "Ramesh Kumar",
    userId: "demo-user-001",
    requestId: "req-conversation-test-004",
    language: "hi",
    message: "My phone number is 9876543210",
  });

  if (!step4) {
    console.log("❌ Step 4 failed");
    return;
  }

  console.log("\n🎉 Conversation flow test completed!");
  console.log("\n📊 Summary:");
  console.log(
    `✅ Payment Issue Follow-up: ${
      step2?.action === "auto_resolve" ? "PASS" : "FAIL"
    }`
  );
  console.log(
    `✅ OTP Issue Follow-up: ${
      step4?.action === "auto_resolve" ? "PASS" : "FAIL"
    }`
  );
}

// Run the test
testConversationFlow().catch(console.error);
