/**
 * GET /api/process - Process events retrieval endpoint
 *
 * Returns process events for a given request ID.
 */

import { NextResponse } from "next/server";
import mongoClient from "@/lib/mongoClient";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestId = searchParams.get("request_id");

    // Validate request_id parameter
    if (!requestId) {
      return NextResponse.json(
        {
          status: "error",
          error: "Missing request_id parameter",
          message: "Please provide a request_id query parameter",
        },
        { status: 400 }
      );
    }

    // Validate request_id format
    if (typeof requestId !== "string" || requestId.trim().length === 0) {
      return NextResponse.json(
        {
          status: "error",
          error: "Invalid request_id format",
          message: "request_id must be a non-empty string",
        },
        { status: 400 }
      );
    }

    // Get process events from database
    const events = await mongoClient.getProcessEvents(requestId.trim());

    // Format events for response
    const formattedEvents = events.map((event) => ({
      step: event.step,
      status: event.status,
      detail: event.detail,
      ts: event.timestamp,
      duration_ms: event.duration_ms,
      error: event.error,
    }));

    return NextResponse.json({
      request_id: requestId,
      events: formattedEvents,
      total_events: formattedEvents.length,
      status: "ok",
    });
  } catch (error) {
    console.error("Process events retrieval error:", error);

    return NextResponse.json(
      {
        status: "error",
        error: "Internal server error",
        message: "Failed to retrieve process events",
      },
      { status: 500 }
    );
  }
}

// Handle unsupported methods
export async function POST() {
  return NextResponse.json(
    {
      status: "error",
      error: "Method not allowed",
      message: "Use GET to retrieve process events",
    },
    { status: 405 }
  );
}

export async function PUT() {
  return NextResponse.json(
    {
      status: "error",
      error: "Method not allowed",
      message: "Use GET to retrieve process events",
    },
    { status: 405 }
  );
}

export async function DELETE() {
  return NextResponse.json(
    {
      status: "error",
      error: "Method not allowed",
      message: "Use GET to retrieve process events",
    },
    { status: 405 }
  );
}
