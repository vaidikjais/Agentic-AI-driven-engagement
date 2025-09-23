import { NextResponse } from "next/server";
import { getDb } from "../../../../lib/mongoClient.js";

export async function GET() {
  try {
    const db = await getDb();
    const tickets = await db
      .collection("tickets")
      .find({}, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .toArray();

    // Transform tickets to match frontend expectations
    const payload = tickets.map((t) => ({
      ticket_id: t.ticket_id,
      title: t.original_message || t.title || "Untitled Ticket",
      description:
        t.masked_message ||
        t.original_message ||
        t.title ||
        "No description available",
      created: t.created_at || t.created || new Date().toISOString(),
      customer_id: t.customer_id || "Unknown",
      priority: t.priority || "medium",
      confidence: t.confidence || 0.9,
      status: t.status || "Open",
      category: t.category || "general",
    }));

    return NextResponse.json({ tickets: payload });
  } catch (err) {
    console.error("GET /api/admin/tickets error", err);
    return NextResponse.json(
      { error: "Failed to fetch tickets" },
      { status: 500 }
    );
  }
}
