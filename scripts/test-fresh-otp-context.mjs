#!/usr/bin/env node

/**
 * Test Fresh OTP Context Fix
 *
 * This script tests the OTP context fix with a fresh session.
 */

import dotenv from "dotenv";

// Load environment variables
dotenv.config({ path: ".env.local" });

// Configuration
const API_BASE_URL = "http://localhost:3002";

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
        message: scenario.message,
        userId: scenario.userId,
        userName: scenario.userName,
        sessionId: scenario.sessionId,
        channel: "web",
        lang: "en",
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(
        `API Error: ${response.status} - ${
          errorData.error || response.statusText
        }`
      );
    }

    const data = await response.json();
    console.log("✅ Response received:");
    console.log(`🎯 Action: ${data.action}`);
    console.log(`🔧 Tool: ${data.tool || "None"}`);
    console.log(`📄 Message: ${data.user_message?.substring(0, 100)}...`);
    return data;
  } catch (error) {
    console.error("❌ Test failed:", error.message);
    return { error: error.message };
  }
}

async function runTest() {
  const userId = "testUser456";
  const userName = "Test User";
  const sessionId = `fresh_session_${Date.now()}`;

  console.log("🚀 Testing Fresh OTP Context Fix");
  console.log("============================================================");

  console.log(`\n📋 Fresh OTP Test Session: ${sessionId}`);

  // Step 1: User reports OTP issue
  const step1 = await testConversationScenario({
    name: "OTP Issue - Initial Query",
    step: "1/2",
    userId,
    userName,
    sessionId,
    message: "I didn't get the OTP",
  });

  if (step1.error || !step1.action || step1.action !== "clarify") {
    console.error(
      "❌ Test failed at Step 1: Expected clarification for OTP issue."
    );
    return;
  }
  console.log("✅ Step 1 passed: System asked for phone number.");

  // Wait a moment
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Step 2: User provides phone number
  const step2 = await testConversationScenario({
    name: "OTP Issue - Follow-up with phone",
    step: "2/2",
    userId,
    userName,
    sessionId,
    message: "My phone number is 9876543210",
  });

  if (step2.error) {
    console.error("❌ Test failed at Step 2: API error.");
    return;
  }

  console.log(`\n📊 Final Result:`);
  console.log(`🎯 Action: ${step2.action}`);
  console.log(`🔧 Tool: ${step2.tool || "None"}`);

  if (step2.action === "auto_resolve" && step2.tool === "resendOTP") {
    console.log("✅ SUCCESS: OTP context is working correctly!");
  } else {
    console.log("❌ FAIL: OTP context is still not working.");
    console.log(`Expected: action=auto_resolve, tool=resendOTP`);
    console.log(`Got: action=${step2.action}, tool=${step2.tool || "None"}`);
  }
}

runTest();
