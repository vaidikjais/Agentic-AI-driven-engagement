#!/usr/bin/env node

/**
 * Run Three-Scenario Demo for TVS Credit Agentic Ticketing
 *
 * This script runs the three demo scenarios and displays results.
 */

import { MongoClient } from "mongodb";
import dotenv from "dotenv";
import { DEMO } from "../src/config/demoConfig.mjs";

// Load environment variables
dotenv.config({ path: ".env.local" });

// Configuration
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://localhost:27017/tvs_agentic";
const API_BASE_URL = "http://localhost:3000";

let client;
let db;

/**
 * Connect to MongoDB
 */
async function connectToMongo() {
  try {
    client = new MongoClient(MONGO_URI);
    await client.connect();
    db = client.db("tvs_agentic");
    console.log("✅ Connected to MongoDB");
  } catch (error) {
    console.error("❌ Failed to connect to MongoDB:", error.message);
    throw error;
  }
}

/**
 * Run scenario via API
 * @param {Object} scenario - Scenario data
 * @returns {Object} - API response
 */
async function runScenarioViaAPI(scenario) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/message`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(scenario.request),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error(`❌ API Error for ${scenario.name}:`, error.message);
    return null;
  }
}

/**
 * Get process events for request
 * @param {string} requestId - Request ID
 * @returns {Array} - Process events
 */
async function getProcessEvents(requestId) {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/process?request_id=${requestId}`
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const result = await response.json();
    return result.events || [];
  } catch (error) {
    console.error("❌ Error getting process events:", error.message);
    return [];
  }
}

/**
 * Get ticket from database
 * @param {string} ticketId - Ticket ID
 * @returns {Object} - Ticket data
 */
async function getTicketFromDB(ticketId) {
  try {
    const collection = db.collection("tickets");
    return await collection.findOne({ ticket_id: ticketId });
  } catch (error) {
    console.error("❌ Error getting ticket from DB:", error.message);
    return null;
  }
}

/**
 * Display scenario results
 * @param {Object} scenario - Scenario data
 * @param {Object} response - API response
 * @param {Array} events - Process events
 */
async function displayScenarioResults(scenario, response, events) {
  console.log(`\n${"=".repeat(80)}`);
  console.log(`📋 SCENARIO: ${scenario.name}`);
  console.log(`${"=".repeat(80)}`);

  console.log(`\n👤 User: ${scenario.user.name} (${scenario.user.user_id})`);
  console.log(`🌐 Language: ${scenario.user.preferred_lang}`);
  console.log(`💬 Message: "${scenario.request.text}"`);

  if (response) {
    console.log(`\n✅ API Response:`);
    console.log(`   Request ID: ${response.request_id}`);
    console.log(`   Action: ${response.action}`);
    console.log(`   Status: ${response.status}`);
    console.log(`   Processing Time: ${response.processing_time_ms}ms`);

    if (response.ticket_id) {
      console.log(`   Ticket ID: ${response.ticket_id}`);

      // Get ticket details from DB
      const ticket = await getTicketFromDB(response.ticket_id);
      if (ticket) {
        console.log(`   Ticket Status: ${ticket.status}`);
        console.log(`   Ticket Priority: ${ticket.priority}`);
        console.log(`   Ticket Intent: ${ticket.intent}`);
      }
    }

    if (response.user_message) {
      console.log(`\n🤖 Agent Response:`);
      console.log(`   "${response.user_message}"`);
    }

    if (response.clarification_message) {
      console.log(`\n❓ Clarification Requested:`);
      console.log(`   "${response.clarification_message}"`);
    }
  } else {
    console.log(`\n❌ No API response received`);
  }

  if (events && events.length > 0) {
    console.log(`\n📊 Process Events (${events.length} steps):`);
    events.slice(-8).forEach((event, index) => {
      const statusIcon =
        event.status === "success"
          ? "✅"
          : event.status === "error"
          ? "❌"
          : event.status === "started"
          ? "🔄"
          : "📝";
      console.log(
        `   ${index + 1}. ${statusIcon} ${event.step} (${event.status})`
      );
      if (event.detail && Object.keys(event.detail).length > 0) {
        const detailStr = JSON.stringify(event.detail, null, 2).replace(
          /\n/g,
          "\n      "
        );
        console.log(`      ${detailStr}`);
      }
    });
  }
}

/**
 * Run all demo scenarios
 */
async function runDemoScenarios() {
  console.log("🚀 Starting TVS Credit Agentic Ticketing Demo");
  console.log(`API Base URL: ${API_BASE_URL}`);
  console.log(`MongoDB URI: ${MONGO_URI}`);

  // Connect to MongoDB
  await connectToMongo();

  // Define demo scenarios
  const scenarios = [
    {
      name: "Scenario A: EMI Reconciliation (Auto-Resolve)",
      user: DEMO.DEMO_USERS[0], // Ramesh Kumar (Hindi)
      request: {
        request_id: "req_demo_scenario_a",
        customer_id: DEMO.DEMO_USERS[0].user_id,
        userId: DEMO.DEMO_USERS[0].user_id,
        channel: "web",
        lang: DEMO.DEMO_USERS[0].preferred_lang,
        text: "मेरी EMI failed; TXN123456; ₹1540",
      },
    },
    {
      name: "Scenario B: OTP Resend (Auto-Resolve)",
      user: DEMO.DEMO_USERS[1], // Jyoti Sharma (English)
      request: {
        request_id: "req_demo_scenario_b",
        customer_id: DEMO.DEMO_USERS[1].user_id,
        userId: DEMO.DEMO_USERS[1].user_id,
        channel: "web",
        lang: DEMO.DEMO_USERS[1].preferred_lang,
        text: "I didn't get the OTP.",
      },
    },
    {
      name: "Scenario C: EMI Change & Waiver (Escalation)",
      user: DEMO.DEMO_USERS[2], // Prakash Reddy (Tamil)
      request: {
        request_id: "req_demo_scenario_c",
        customer_id: DEMO.DEMO_USERS[2].user_id,
        userId: DEMO.DEMO_USERS[2].user_id,
        channel: "web",
        lang: DEMO.DEMO_USERS[2].preferred_lang,
        text: "Please change my EMI amount and waive the late fee",
      },
    },
    {
      name: "Scenario D: Payment Issue - Missing Transaction ID (Clarification)",
      user: DEMO.DEMO_USERS[0], // Ramesh Kumar (Hindi)
      request: {
        request_id: "req_demo_scenario_d",
        customer_id: DEMO.DEMO_USERS[0].user_id,
        userId: DEMO.DEMO_USERS[0].user_id,
        channel: "web",
        lang: DEMO.DEMO_USERS[0].preferred_lang,
        text: "मेरी payment failed है",
      },
    },
    {
      name: "Scenario E: Payment Issue - Missing Amount (Clarification)",
      user: DEMO.DEMO_USERS[1], // Jyoti Sharma (English)
      request: {
        request_id: "req_demo_scenario_e",
        customer_id: DEMO.DEMO_USERS[1].user_id,
        userId: DEMO.DEMO_USERS[1].user_id,
        channel: "web",
        lang: DEMO.DEMO_USERS[1].preferred_lang,
        text: "My payment failed for TXN123456",
      },
    },
    {
      name: "Scenario F: OTP Issue - Missing Phone (Clarification)",
      user: DEMO.DEMO_USERS[2], // Prakash Reddy (Tamil)
      request: {
        request_id: "req_demo_scenario_f",
        customer_id: DEMO.DEMO_USERS[2].user_id,
        userId: DEMO.DEMO_USERS[2].user_id,
        channel: "web",
        lang: DEMO.DEMO_USERS[2].preferred_lang,
        text: "OTP வரவில்லை",
      },
    },
  ];

  // Run each scenario
  for (let i = 0; i < scenarios.length; i++) {
    const scenario = scenarios[i];
    console.log(`\n🔄 Running ${scenario.name}...`);

    // Run scenario via API
    const response = await runScenarioViaAPI(scenario);

    // Get process events
    let events = [];
    if (response && response.request_id) {
      events = await getProcessEvents(response.request_id);
    }

    // Display results
    await displayScenarioResults(scenario, response, events);

    // Add delay between scenarios
    if (i < scenarios.length - 1) {
      console.log("\n⏳ Waiting 2 seconds before next scenario...");
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }

  // Summary
  console.log(`\n${"=".repeat(80)}`);
  console.log("📊 DEMO SUMMARY");
  console.log(`${"=".repeat(80)}`);
  console.log("✅ All three scenarios completed");
  console.log("📋 Check MongoDB for tickets and process events");
  console.log("🔍 Check Qdrant for RAG retrieval results");
  console.log("\n🎉 Demo completed successfully!");
}

/**
 * Main function
 */
async function main() {
  try {
    await runDemoScenarios();
  } catch (error) {
    console.error("❌ Demo failed:", error.message);
    process.exit(1);
  } finally {
    if (client) {
      await client.close();
      console.log("\n🔌 MongoDB connection closed");
    }
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { runDemoScenarios };
