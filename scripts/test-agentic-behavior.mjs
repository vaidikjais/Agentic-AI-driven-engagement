#!/usr/bin/env node

/**
 * Test Agentic Behavior - Demonstrates Question-Asking Capabilities
 *
 * This script tests the enhanced agentic behavior by sending incomplete
 * messages and showing how the system asks clarifying questions.
 */

import dotenv from "dotenv";

// Load environment variables
dotenv.config({ path: ".env.local" });

// Configuration
const API_BASE_URL = "http://localhost:3000";

/**
 * Test a scenario via API
 * @param {Object} testCase - Test case data
 * @returns {Object} - API response
 */
async function testScenario(testCase) {
  try {
    console.log(`\n🧪 Testing: ${testCase.name}`);
    console.log(`📝 Message: "${testCase.message}"`);
    console.log(`👤 User: ${testCase.userName} (${testCase.userId})`);

    const response = await fetch(`${API_BASE_URL}/api/message`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(testCase.request),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const result = await response.json();

    console.log(`\n🤖 Agent Response:`);
    console.log(`   Action: ${result.action}`);
    console.log(`   Message: "${result.user_message}"`);

    if (result.clarification_message) {
      console.log(`\n❓ Clarification Requested:`);
      console.log(`   "${result.clarification_message}"`);
    }

    return result;
  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
    return null;
  }
}

/**
 * Run agentic behavior tests
 */
async function runAgenticTests() {
  console.log("🚀 Testing Enhanced Agentic Behavior");
  console.log("=".repeat(60));

  const testCases = [
    {
      name: "Payment Issue - Missing Transaction ID",
      userName: "Ramesh Kumar",
      userId: "U1001",
      message: "मेरी payment failed है",
      request: {
        request_id: "test_payment_missing_txn",
        customer_id: "U1001",
        userId: "U1001",
        channel: "web",
        lang: "hi",
        text: "मेरी payment failed है",
      },
    },
    {
      name: "Payment Issue - Missing Amount",
      userName: "Jyoti Sharma",
      userId: "U1002",
      message: "My payment failed for TXN123456",
      request: {
        request_id: "test_payment_missing_amount",
        customer_id: "U1002",
        userId: "U1002",
        channel: "web",
        lang: "en",
        text: "My payment failed for TXN123456",
      },
    },
    {
      name: "OTP Issue - Missing Phone Number",
      userName: "Prakash Reddy",
      userId: "U1003",
      message: "OTP வரவில்லை",
      request: {
        request_id: "test_otp_missing_phone",
        customer_id: "U1003",
        userId: "U1003",
        channel: "web",
        lang: "ta",
        text: "OTP வரவில்லை",
      },
    },
    {
      name: "General Inquiry - Needs Clarification",
      userName: "Ramesh Kumar",
      userId: "U1001",
      message: "I need help",
      request: {
        request_id: "test_general_inquiry",
        customer_id: "U1001",
        userId: "U1001",
        channel: "web",
        lang: "en",
        text: "I need help",
      },
    },
    {
      name: "Complete Payment Issue - Should Auto-Resolve",
      userName: "Jyoti Sharma",
      userId: "U1002",
      message: "My payment failed for TXN123456 amount ₹1500",
      request: {
        request_id: "test_complete_payment",
        customer_id: "U1002",
        userId: "U1002",
        channel: "web",
        lang: "en",
        text: "My payment failed for TXN123456 amount ₹1500",
      },
    },
  ];

  let clarificationCount = 0;
  let autoResolveCount = 0;
  let escalationCount = 0;

  for (const testCase of testCases) {
    const result = await testScenario(testCase);

    if (result) {
      switch (result.action) {
        case "clarify":
          clarificationCount++;
          break;
        case "auto_resolve":
          autoResolveCount++;
          break;
        case "needs_human":
          escalationCount++;
          break;
      }
    }

    // Add delay between tests
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  // Summary
  console.log("\n" + "=".repeat(60));
  console.log("📊 AGENTIC BEHAVIOR TEST SUMMARY");
  console.log("=".repeat(60));
  console.log(`❓ Clarification Requests: ${clarificationCount}`);
  console.log(`✅ Auto-Resolved: ${autoResolveCount}`);
  console.log(`👥 Escalated to Human: ${escalationCount}`);
  console.log(`📈 Total Tests: ${testCases.length}`);

  if (clarificationCount > 0) {
    console.log(
      "\n🎉 SUCCESS: The system is asking questions when information is missing!"
    );
    console.log(
      "   This demonstrates true agentic behavior - the system actively"
    );
    console.log("   seeks clarification rather than making assumptions.");
  } else {
    console.log("\n⚠️  WARNING: No clarification requests were made.");
    console.log("   The system might not be asking questions as expected.");
  }

  console.log("\n💡 To see the full agentic behavior:");
  console.log("   1. Try sending incomplete messages in the chat interface");
  console.log("   2. The system should ask for missing information");
  console.log("   3. Provide the requested details to see auto-resolution");
}

/**
 * Main function
 */
async function main() {
  try {
    await runAgenticTests();
  } catch (error) {
    console.error("❌ Test failed:", error.message);
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { runAgenticTests };
