#!/usr/bin/env node

/**
 * Seed MongoDB with demo data for TVS Credit Agentic Ticketing
 *
 * This script creates demo users, transactions, and initializes collections
 * for the three-scenario demo.
 */

import { MongoClient } from "mongodb";
import dotenv from "dotenv";
import { DEMO } from "../src/config/demoConfig.mjs";

// Load environment variables
dotenv.config({ path: ".env.local" });

// Configuration
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://localhost:27017/tvs_agentic";
const DB_NAME = "tvs_agentic";

let client;
let db;

/**
 * Connect to MongoDB
 */
async function connectToMongo() {
  try {
    client = new MongoClient(MONGO_URI);
    await client.connect();
    db = client.db(DB_NAME);
    console.log("✅ Connected to MongoDB");
  } catch (error) {
    console.error("❌ Failed to connect to MongoDB:", error.message);
    throw error;
  }
}

/**
 * Create indexes for better performance
 */
async function createIndexes() {
  console.log("📊 Creating indexes...");

  try {
    // Users collection indexes
    await db.collection("users").createIndex({ user_id: 1 }, { unique: true });
    await db.collection("users").createIndex({ phone: 1 }, { unique: true });

    // Transactions collection indexes
    await db
      .collection("transactions")
      .createIndex({ txn: 1 }, { unique: true });
    await db.collection("transactions").createIndex({ user_id: 1 });
    await db.collection("transactions").createIndex({ gateway_status: 1 });

    // Tickets collection indexes
    await db
      .collection("tickets")
      .createIndex({ ticket_id: 1 }, { unique: true });
    await db
      .collection("tickets")
      .createIndex({ request_id: 1 }, { unique: true });
    await db.collection("tickets").createIndex({ customer_id: 1 });
    await db.collection("tickets").createIndex({ status: 1 });
    await db.collection("tickets").createIndex({ created_at: -1 });

    // Process events collection indexes
    await db.collection("process_events").createIndex({ request_id: 1 });
    await db.collection("process_events").createIndex({ timestamp: -1 });
    await db.collection("process_events").createIndex({ step: 1 });

    // Tool logs collection indexes
    await db.collection("tool_logs").createIndex({ request_id: 1 });
    await db.collection("tool_logs").createIndex({ tool_name: 1 });
    await db.collection("tool_logs").createIndex({ timestamp: -1 });

    console.log("✅ Indexes created successfully");
  } catch (error) {
    console.error("❌ Error creating indexes:", error.message);
    throw error;
  }
}

/**
 * Seed demo users
 */
async function seedUsers() {
  console.log("👥 Seeding demo users...");

  try {
    const usersCollection = db.collection("users");

    // Clear existing users
    await usersCollection.deleteMany({});

    // Insert demo users
    const result = await usersCollection.insertMany(DEMO.DEMO_USERS);
    console.log(`✅ Inserted ${result.insertedCount} demo users`);

    // Verify users
    const userCount = await usersCollection.countDocuments();
    console.log(`📊 Total users in database: ${userCount}`);
  } catch (error) {
    console.error("❌ Error seeding users:", error.message);
    throw error;
  }
}

/**
 * Seed demo transaction
 */
async function seedTransaction() {
  console.log("💳 Seeding demo transaction...");

  try {
    const transactionsCollection = db.collection("transactions");

    // Clear existing transactions
    await transactionsCollection.deleteMany({});

    // Insert demo transaction
    const result = await transactionsCollection.insertOne(
      DEMO.DEMO_TRANSACTION
    );
    console.log(`✅ Inserted demo transaction: ${result.insertedId}`);

    // Verify transaction
    const transaction = await transactionsCollection.findOne({
      txn: DEMO.DEMO_TRANSACTION.txn,
    });
    console.log(`📊 Transaction details:`, {
      txn: transaction.txn,
      user_id: transaction.user_id,
      amount: transaction.amount,
      gateway_status: transaction.gateway_status,
      ledger_posted: transaction.ledger_posted,
    });
  } catch (error) {
    console.error("❌ Error seeding transaction:", error.message);
    throw error;
  }
}

/**
 * Initialize empty collections
 */
async function initializeCollections() {
  console.log("📁 Initializing collections...");

  try {
    // Clear tickets collection
    await db.collection("tickets").deleteMany({});
    console.log("✅ Cleared tickets collection");

    // Clear process events collection
    await db.collection("process_events").deleteMany({});
    console.log("✅ Cleared process_events collection");

    // Clear tool logs collection
    await db.collection("tool_logs").deleteMany({});
    console.log("✅ Cleared tool_logs collection");
  } catch (error) {
    console.error("❌ Error initializing collections:", error.message);
    throw error;
  }
}

/**
 * Verify database state
 */
async function verifyDatabase() {
  console.log("🔍 Verifying database state...");

  try {
    const collections = await db.listCollections().toArray();
    console.log(
      "📊 Available collections:",
      collections.map((c) => c.name)
    );

    const userCount = await db.collection("users").countDocuments();
    const transactionCount = await db
      .collection("transactions")
      .countDocuments();
    const ticketCount = await db.collection("tickets").countDocuments();
    const eventCount = await db.collection("process_events").countDocuments();

    console.log("📊 Collection counts:");
    console.log(`   Users: ${userCount}`);
    console.log(`   Transactions: ${transactionCount}`);
    console.log(`   Tickets: ${ticketCount}`);
    console.log(`   Process Events: ${eventCount}`);
  } catch (error) {
    console.error("❌ Error verifying database:", error.message);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  console.log("🚀 Starting MongoDB demo seeding process...");
  console.log(`MongoDB URI: ${MONGO_URI}`);
  console.log(`Database: ${DB_NAME}`);

  try {
    // Connect to MongoDB
    await connectToMongo();

    // Create indexes
    await createIndexes();

    // Seed demo data
    await seedUsers();
    await seedTransaction();
    await initializeCollections();

    // Verify database state
    await verifyDatabase();

    console.log("\n🎉 MongoDB demo seeding completed successfully!");
  } catch (error) {
    console.error("❌ Error during seeding:", error.message);
    process.exit(1);
  } finally {
    if (client) {
      await client.close();
      console.log("🔌 MongoDB connection closed");
    }
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { main as seedMongoDemo };
