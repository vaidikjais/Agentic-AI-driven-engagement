import { NextResponse } from "next/server";
import { getDb } from "../../../../lib/mongoClient.js";

export async function GET() {
  try {
    const db = await getDb();

    // Get all conversations grouped by session
    const conversations = await db
      .collection("conversations")
      .find({})
      .sort({ created_at: -1 })
      .toArray();

    // Group conversations by session_id
    const sessionGroups = {};
    conversations.forEach((conv) => {
      if (!sessionGroups[conv.session_id]) {
        sessionGroups[conv.session_id] = {
          session_id: conv.session_id,
          user_id: conv.user_id,
          conversations: [],
          created_at: conv.created_at,
          updated_at: conv.created_at,
        };
      }
      sessionGroups[conv.session_id].conversations.push(conv);
      // Update the latest timestamp
      if (conv.created_at > sessionGroups[conv.session_id].updated_at) {
        sessionGroups[conv.session_id].updated_at = conv.created_at;
      }
    });

    // Get tickets for each session
    const tickets = await db
      .collection("tickets")
      .find({})
      .sort({ created_at: -1 })
      .toArray();

    // Get process events for audit trail
    const processEvents = await db
      .collection("process_events")
      .find({})
      .sort({ timestamp: -1 })
      .toArray();

    // Group process events by request_id
    const eventsByRequest = {};
    processEvents.forEach((event) => {
      if (!eventsByRequest[event.request_id]) {
        eventsByRequest[event.request_id] = [];
      }
      eventsByRequest[event.request_id].push(event);
    });

    // Only show actual tickets, not conversation-based entries
    const conversationTickets = [];

    // Process each ticket
    tickets.forEach((ticket) => {
      const ticketEvents = eventsByRequest[ticket.request_id] || [];

      // Find the session for this ticket
      const session = Object.values(sessionGroups).find(
        (s) => s.user_id === ticket.customer_id
      );

      conversationTickets.push({
        ticket_id: ticket.ticket_id,
        title: ticket.masked_message || ticket.original_message || "Ticket",
        description:
          ticket.masked_message || ticket.original_message || "No description",
        created: ticket.created_at,
        customer_id: ticket.customer_id,
        priority: ticket.priority || "medium",
        status: ticket.status || "Open",
        category: ticket.category || "general",
        session_id: session?.session_id || "unknown",
        conversation_count: session?.conversations?.length || 0,
        last_activity: ticket.updated_at || ticket.created_at,
        type: "ticket",
        intent: ticket.intent,
        action: ticket.action,
        requires_approval: ticket.requires_approval || false,
        audit_events: ticketEvents,
      });
    });

    // Sort by last activity
    conversationTickets.sort(
      (a, b) => new Date(b.last_activity) - new Date(a.last_activity)
    );

    return NextResponse.json({
      tickets: conversationTickets,
      total: conversationTickets.length,
    });
  } catch (err) {
    console.error("GET /api/admin/conversations error", err);
    return NextResponse.json(
      { error: "Failed to fetch conversations" },
      { status: 500 }
    );
  }
}
