#!/usr/bin/env node

/**
 * Test Conversation Context Awareness
 *
 * This script tests the enhanced conversation flow where the system
 * remembers what questions it asked and uses that context to make
 * appropriate decisions when the user provides the requested information.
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
        "x-demo-user-id": scenario.userId,
      },
      body: JSON.stringify({
        request_id: `req-context-test-${Date.now()}`,
        customer_id: scenario.userId,
        userId: scenario.userId,
        channel: "web",
        lang: scenario.language || "en",
        text: scenario.message,
        sessionId: scenario.sessionId, // Use same session for conversation continuity
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const result = await response.json();

    console.log(`\n🤖 Agent Response:`);
    console.log(`   Action: ${result.action}`);
    console.log(`   Message: "${result.user_message}"`);
    console.log(`   Session ID: ${result.session_id}`);

    if (result.clarification_message) {
      console.log(`\n❓ Clarification Requested:`);
      console.log(`   "${result.clarification_message}"`);
    }

    return {
      ...result,
      sessionId: result.session_id,
    };
  } catch (error) {
    console.error(`❌ Error testing scenario: ${error.message}`);
    return null;
  }
}

/**
 * Test conversation context awareness
 */
async function testConversationContext() {
  console.log("🚀 Testing Enhanced Conversation Context Awareness");
  console.log("=".repeat(70));

  // Test Case 1: Payment Issue with Follow-up
  console.log("\n📋 TEST CASE 1: Payment Issue with Follow-up");
  console.log("-".repeat(50));

  let sessionId = null;
  let step1Result = null;

  // Step 1: User reports payment issue without details
  step1Result = await testConversationScenario({
    name: "Payment Issue - Initial Report",
    step: "1/3 - Initial report without details",
    userName: "Jyoti Sharma",
    userId: "U1002",
    message: "My payment failed",
    language: "en",
    sessionId: sessionId,
  });

  if (step1Result) {
    sessionId = step1Result.sessionId;
    console.log(`\n✅ Expected: Should ask for transaction ID and amount`);
    console.log(`   Actual: ${step1Result.action}`);
    console.log(
      `   Context: ${
        step1Result.action === "clarify"
          ? "✅ Correctly asking for information"
          : "❌ Not asking for information"
      }`
    );
  }

  // Step 2: User provides transaction ID only
  if (sessionId) {
    const step2Result = await testConversationScenario({
      name: "Payment Issue - Partial Information",
      step: "2/3 - User provides transaction ID only",
      userName: "Jyoti Sharma",
      userId: "U1002",
      message: "My transaction ID is TXN123456",
      language: "en",
      sessionId: sessionId,
    });

    if (step2Result) {
      console.log(
        `\n✅ Expected: Should ask for amount (since only TXN provided)`
      );
      console.log(`   Actual: ${step2Result.action}`);
      console.log(
        `   Context: ${
          step2Result.action === "clarify"
            ? "✅ Correctly asking for remaining information"
            : "❌ Not using context properly"
        }`
      );
    }

    // Step 3: User provides amount
    if (step2Result) {
      const step3Result = await testConversationScenario({
        name: "Payment Issue - Complete Information",
        step: "3/3 - User provides amount",
        userName: "Jyoti Sharma",
        userId: "U1002",
        message: "The amount is ₹1500",
        language: "en",
        sessionId: sessionId,
      });

      if (step3Result) {
        console.log(`\n✅ Expected: Should auto-resolve with payment retry`);
        console.log(`   Actual: ${step3Result.action}`);
        console.log(
          `   Context: ${
            step3Result.action === "auto_resolve"
              ? "✅ Correctly using context to resolve"
              : "❌ Not using context properly"
          }`
        );
      }
    }
  }

  // Test Case 2: OTP Issue with Follow-up
  console.log("\n\n📋 TEST CASE 2: OTP Issue with Follow-up");
  console.log("-".repeat(50));

  sessionId = null;

  // Step 1: User reports OTP issue
  const otpStep1Result = await testConversationScenario({
    name: "OTP Issue - Initial Report",
    step: "1/2 - Initial OTP issue report",
    userName: "Prakash Reddy",
    userId: "U1003",
    message: "OTP வரவில்லை",
    language: "ta",
    sessionId: sessionId,
  });

  if (otpStep1Result) {
    sessionId = otpStep1Result.sessionId;
    console.log(`\n✅ Expected: Should ask for phone number`);
    console.log(`   Actual: ${otpStep1Result.action}`);
    console.log(
      `   Context: ${
        otpStep1Result.action === "clarify"
          ? "✅ Correctly asking for phone number"
          : "❌ Not asking for information"
      }`
    );
  }

  // Step 2: User provides phone number
  if (sessionId) {
    const otpStep2Result = await testConversationScenario({
      name: "OTP Issue - Phone Number Provided",
      step: "2/2 - User provides phone number",
      userName: "Prakash Reddy",
      userId: "U1003",
      message: "My phone number is 9876543210",
      language: "ta",
      sessionId: sessionId,
    });

    if (otpStep2Result) {
      console.log(`\n✅ Expected: Should auto-resolve with OTP resend`);
      console.log(`   Actual: ${otpStep2Result.action}`);
      console.log(
        `   Context: ${
          otpStep2Result.action === "auto_resolve"
            ? "✅ Correctly using context to resolve"
            : "❌ Not using context properly"
        }`
      );
    }
  }

  // Test Case 3: EMI Change with Follow-up (should escalate)
  console.log("\n\n📋 TEST CASE 3: EMI Change with Follow-up (Escalation)");
  console.log("-".repeat(50));

  sessionId = null;

  // Step 1: User requests EMI change
  const emiStep1Result = await testConversationScenario({
    name: "EMI Change - Initial Request",
    step: "1/2 - Initial EMI change request",
    userName: "Ramesh Kumar",
    userId: "U1001",
    message: "I want to change my EMI amount",
    language: "hi",
    sessionId: sessionId,
  });

  if (emiStep1Result) {
    sessionId = emiStep1Result.sessionId;
    console.log(`\n✅ Expected: Should ask for required information`);
    console.log(`   Actual: ${emiStep1Result.action}`);
    console.log(
      `   Context: ${
        emiStep1Result.action === "clarify"
          ? "✅ Correctly asking for information"
          : "❌ Not asking for information"
      }`
    );
  }

  // Step 2: User provides information
  if (sessionId) {
    const emiStep2Result = await testConversationScenario({
      name: "EMI Change - Information Provided",
      step: "2/2 - User provides required information",
      userName: "Ramesh Kumar",
      userId: "U1001",
      message:
        "Current EMI is ₹5000, I want to change it to ₹3000 due to financial hardship",
      language: "hi",
      sessionId: sessionId,
    });

    if (emiStep2Result) {
      console.log(
        `\n✅ Expected: Should escalate to human (sensitive request)`
      );
      console.log(`   Actual: ${emiStep2Result.action}`);
      console.log(
        `   Context: ${
          emiStep2Result.action === "needs_human"
            ? "✅ Correctly escalating sensitive request"
            : "❌ Not handling sensitive request properly"
        }`
      );
    }
  }

  // Summary
  console.log("\n" + "=".repeat(70));
  console.log("📊 CONVERSATION CONTEXT TEST SUMMARY");
  console.log("=".repeat(70));
  console.log("✅ The system should now:");
  console.log("   1. Ask questions when information is missing");
  console.log("   2. Remember what questions were asked");
  console.log(
    "   3. Use context to make decisions when user provides information"
  );
  console.log("   4. Escalate sensitive requests appropriately");
  console.log(
    "   5. Maintain conversation continuity across multiple messages"
  );

  console.log("\n💡 Key Improvements:");
  console.log("   - Conversation context is now passed to decision maker");
  console.log("   - System analyzes previous questions and responses");
  console.log("   - Follow-up responses are handled contextually");
  console.log("   - Assistant responses are stored for future context");

  console.log("\n🎯 To test manually:");
  console.log("   1. Start the system: npm run dev");
  console.log("   2. Go to /chat and select a demo user");
  console.log("   3. Send incomplete messages and observe question-asking");
  console.log(
    "   4. Provide the requested information and see context-aware responses"
  );
}

// Run the test
if (import.meta.url === `file://${process.argv[1]}`) {
  testConversationContext().catch(console.error);
}

export { testConversationContext };
