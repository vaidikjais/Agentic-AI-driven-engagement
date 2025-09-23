#!/usr/bin/env node

/**
 * Seed Demo Users for TVS Credit Agentic Ticketing
 *
 * This script creates exactly 3 demo users for the user selection feature.
 * No authentication required - connects directly to MongoDB with --noauth.
 */

import { MongoClient } from "mongodb";
import dotenv from "dotenv";

// Load environment variables
dotenv.config({ path: ".env.local" });

// Configuration
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://localhost:27017/tvs_agentic";
const DB_NAME = "tvs_agentic";

let client;
let db;

/**
 * Connect to MongoDB (no authentication required)
 */
async function connectToMongo() {
  try {
    client = new MongoClient(MONGO_URI);
    await client.connect();
    db = client.db(DB_NAME);
    console.log("✅ Connected to MongoDB (no auth)");
  } catch (error) {
    console.error("❌ Failed to connect to MongoDB:", error.message);
    throw error;
  }
}

/**
 * Seed the 3 demo users
 */
async function seedDemoUsers() {
  console.log("👥 Seeding demo users...");

  try {
    const usersCollection = db.collection("users");

    // Clear existing users
    await usersCollection.deleteMany({});
    console.log("🗑️  Cleared existing users");

    // Insert the 3 demo users
    const demoUsers = [
      {
        user_id: "U1001",
        name: "Ramesh Kumar",
        phone: "+919812345610",
        preferred_lang: "hi",
      },
      {
        user_id: "U1002",
        name: "Jyoti Sharma",
        phone: "+919812345678",
        preferred_lang: "en",
      },
      {
        user_id: "U1003",
        name: "Prakash Reddy",
        phone: "+919812345633",
        preferred_lang: "ta",
      },
    ];

    const result = await usersCollection.insertMany(demoUsers);
    console.log(`✅ Inserted ${result.insertedCount} demo users`);

    // Verify users
    const userCount = await usersCollection.countDocuments();
    console.log(`📊 Total users in database: ${userCount}`);

    // Display seeded users
    console.log("\n📋 Seeded Users:");
    demoUsers.forEach((user) => {
      console.log(`   ${user.user_id}: ${user.name} (${user.preferred_lang})`);
    });
  } catch (error) {
    console.error("❌ Error seeding users:", error.message);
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

    console.log("✅ Indexes created successfully");
  } catch (error) {
    console.error("❌ Error creating indexes:", error.message);
    throw error;
  }
}

/**
 * Verify database state
 */
async function verifyDatabase() {
  console.log("🔍 Verifying database state...");

  try {
    const userCount = await db.collection("users").countDocuments();
    console.log(`📊 Users collection count: ${userCount}`);

    if (userCount === 3) {
      console.log("✅ Demo users seeded successfully");
    } else {
      console.log(`⚠️  Expected 3 users, found ${userCount}`);
    }
  } catch (error) {
    console.error("❌ Error verifying database:", error.message);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  console.log("🚀 Starting demo user seeding process...");
  console.log(`MongoDB URI: ${MONGO_URI}`);
  console.log(`Database: ${DB_NAME}`);

  try {
    // Connect to MongoDB
    await connectToMongo();

    // Create indexes
    await createIndexes();

    // Seed demo users
    await seedDemoUsers();

    // Verify database state
    await verifyDatabase();

    console.log("\n🎉 Demo user seeding completed successfully!");
    console.log("💡 You can now run tests or start the demo application");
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

export { main as seedDemoUsers };
