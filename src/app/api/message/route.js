/**
 * POST /api/message - Main message processing endpoint
 *
 * Processes customer messages through the agentic ticketing system.
 */

import { NextResponse } from "next/server";
import DemoOrchestrator from "@/lib/orchestrator.mjs";
import { getDb } from "@/lib/mongoClient.js";
import { extractPhoneFromText, normalizePhone } from "@/lib/phoneUtils.mjs";
import { maskPII } from "@/lib/piiMask.js";

// Initialize demo orchestrator
const orchestrator = new DemoOrchestrator();

export async function POST(request) {
  try {
    const body = await request.json();

    // Get demo user ID from header
    const demoUserId = request.headers.get("x-demo-user-id");

    // Validate request body
    const validation = validateRequest(body);
    if (!validation.valid) {
      return NextResponse.json(
        {
          status: "error",
          error: validation.error,
          message: "Invalid request format",
        },
        { status: 400 }
      );
    }

    // Handle user mapping
    const userMapping = await mapUser(body, demoUserId);
    if (userMapping.error) {
      return NextResponse.json(
        {
          status: "error",
          error: userMapping.error,
          message: userMapping.message,
        },
        { status: userMapping.status || 400 }
      );
    }

    // Add mapped user to request body
    const requestWithUser = {
      ...body,
      mappedUser: userMapping.mappedUser,
      userMapping: userMapping.mapping,
    };

    // Process the message
    const result = await orchestrator.processMessage(requestWithUser);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Message processing error:", error);

    return NextResponse.json(
      {
        status: "error",
        error: "Internal server error",
        message: "Failed to process message",
      },
      { status: 500 }
    );
  }
}

/**
 * Map user by demo user ID, userId, or phone number
 * @param {Object} body - Request body
 * @param {string} demoUserId - Demo user ID from header
 * @returns {Object} - User mapping result
 */
async function mapUser(body, demoUserId) {
  try {
    const db = await getDb();
    const usersCollection = db.collection("users");
    const processEventsCollection = db.collection("process_events");

    let mappedUser = null;
    let mappingMethod = "none";
    let mappedUserId = null;

    // Method 1: Demo user ID from header (highest priority)
    if (demoUserId) {
      const user = await usersCollection.findOne({ user_id: demoUserId });
      if (user) {
        mappedUser = {
          userId: user.user_id,
          userDoc: {
            _id: user._id,
            user_id: user.user_id,
            name: user.name,
            phone: user.phone,
            preferred_lang: user.preferred_lang,
          },
        };
        mappingMethod = "demo_id";
        mappedUserId = user.user_id;
      }
    }

    // Method 2: Direct userId mapping (fallback)
    if (!mappedUser && body.userId) {
      const user = await usersCollection.findOne({ user_id: body.userId });
      if (user) {
        mappedUser = {
          userId: user.user_id,
          userDoc: {
            _id: user._id,
            user_id: user.user_id,
            name: user.name,
            phone: user.phone,
            preferred_lang: user.preferred_lang,
          },
        };
        mappingMethod = "userId";
        mappedUserId = user.user_id;
      }
    }

    // Method 3: Phone number extraction and mapping
    if (!mappedUser && body.text) {
      // First mask PII to extract phone tokens
      const maskedResult = maskPII(body.text);
      const extractedPhone = extractPhoneFromText(body.text);

      if (extractedPhone) {
        const normalizedPhone = normalizePhone(extractedPhone);
        const users = await usersCollection
          .find({ phone: normalizedPhone })
          .toArray();

        if (users.length === 1) {
          mappedUser = {
            userId: users[0].user_id,
            userDoc: {
              _id: users[0]._id,
              user_id: users[0].user_id,
              name: users[0].name,
              phone: users[0].phone,
              preferred_lang: users[0].preferred_lang,
            },
          };
          mappingMethod = "phone";
          mappedUserId = users[0].user_id;
        } else if (users.length > 1) {
          // Ambiguous phone lookup
          mappingMethod = "ambiguous";
          return {
            error: "ambiguous",
            message: "Multiple users found with this phone number",
            status: 409,
            candidates: users.map((u) => ({
              user_id: u.user_id,
              name: u.name,
              phone_masked: u.phone.replace(
                /(\+91\s?\d{2})\d{5}(\d{2})/,
                "$1*****$2"
              ),
            })),
          };
        }
      }
    }

    // Log user mapping event (upsert to avoid duplicates)
    const requestId = body.request_id || `req_${Date.now()}`;
    const mappingEvent = {
      request_id: requestId,
      step: "user_mapping",
      status: "success",
      detail: {
        mappingMethod,
        mappedUserId,
        timestamp: new Date().toISOString(),
      },
      ts: new Date().toISOString(),
    };

    await processEventsCollection.updateOne(
      { request_id: requestId, step: "user_mapping" },
      { $set: mappingEvent },
      { upsert: true }
    );

    return {
      mappedUser,
      mapping: {
        method: mappingMethod,
        userId: mappedUserId,
      },
    };
  } catch (error) {
    console.error("User mapping error:", error);
    return {
      error: "mapping_failed",
      message: "Failed to map user",
      status: 500,
    };
  }
}

/**
 * Validate incoming request
 * @param {Object} body - Request body
 * @returns {Object} - Validation result
 */
function validateRequest(body) {
  // Required fields
  const requiredFields = ["customer_id", "channel", "text"];

  for (const field of requiredFields) {
    if (!body[field]) {
      return {
        valid: false,
        error: `Missing required field: ${field}`,
      };
    }
  }

  // Validate field types
  if (typeof body.customer_id !== "string") {
    return {
      valid: false,
      error: "customer_id must be a string",
    };
  }

  if (typeof body.text !== "string" || body.text.trim().length === 0) {
    return {
      valid: false,
      error: "text must be a non-empty string",
    };
  }

  // Validate channel
  const validChannels = ["web", "whatsapp", "sms", "demo-web"];
  if (!validChannels.includes(body.channel)) {
    return {
      valid: false,
      error: `Invalid channel. Must be one of: ${validChannels.join(", ")}`,
    };
  }

  // Validate language (optional)
  if (body.lang) {
    const validLanguages = ["auto", "en", "hi", "ta", "te"];
    if (!validLanguages.includes(body.lang)) {
      return {
        valid: false,
        error: `Invalid language. Must be one of: ${validLanguages.join(", ")}`,
      };
    }
  }

  // Validate userId (optional)
  if (body.userId && typeof body.userId !== "string") {
    return {
      valid: false,
      error: "userId must be a string",
    };
  }

  return { valid: true };
}

// Handle unsupported methods
export async function GET() {
  return NextResponse.json(
    {
      status: "error",
      error: "Method not allowed",
      message: "Use POST to send messages",
    },
    { status: 405 }
  );
}

export async function PUT() {
  return NextResponse.json(
    {
      status: "error",
      error: "Method not allowed",
      message: "Use POST to send messages",
    },
    { status: 405 }
  );
}

export async function DELETE() {
  return NextResponse.json(
    {
      status: "error",
      error: "Method not allowed",
      message: "Use POST to send messages",
    },
    { status: 405 }
  );
}
