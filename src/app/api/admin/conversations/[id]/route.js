import { NextResponse } from "next/server";
import { getDb } from "../../../../../lib/mongoClient.js";

export async function GET(req, { params }) {
  try {
    const { id: ticketId } = await params;
    const db = await getDb();

    // Get ticket details
    const ticket = await db
      .collection("tickets")
      .findOne({ ticket_id: ticketId }, { projection: { _id: 0 } });

    if (!ticket) {
      // Check if it's a conversation ID
      const conversationTicket = await db
        .collection("conversations")
        .findOne({ session_id: ticketId.replace("CONV-", "") });

      if (!conversationTicket) {
        return NextResponse.json({ ticket: null }, { status: 404 });
      }

      // Get all conversations for this session
      const conversations = await db
        .collection("conversations")
        .find({ session_id: conversationTicket.session_id })
        .sort({ created_at: 1 })
        .toArray();

      // Get process events for this session
      const processEvents = await db
        .collection("process_events")
        .find({ request_id: conversationTicket.session_id })
        .sort({ timestamp: 1 })
        .toArray();

      const conversationTicketData = {
        ticket_id: ticketId,
        title:
          conversations.find((c) => c.role === "user")?.text_masked ||
          "Conversation",
        description:
          conversations.find((c) => c.role === "user")?.text_masked ||
          "No description",
        created: conversations[0]?.created_at || new Date().toISOString(),
        customer_id: conversationTicket.user_id,
        priority: "medium",
        status: "Open",
        category: "conversation",
        session_id: conversationTicket.session_id,
        conversations: conversations,
        audit: processEvents.map((event) => ({
          step: event.step,
          title: event.step
            .replace(/_/g, " ")
            .replace(/\b\w/g, (l) => l.toUpperCase()),
          message:
            event.detail?.message ||
            event.detail?.summary ||
            `Processed ${event.step}`,
          at: event.timestamp,
          status: event.status,
          detail: event.detail,
        })),
        evidence: [],
        actions: [],
      };

      return NextResponse.json({ ticket: conversationTicketData });
    }

    // Get conversations for this ticket's customer
    const conversations = await db
      .collection("conversations")
      .find({ customer_id: ticket.customer_id })
      .sort({ created_at: 1 })
      .toArray();

    // Get process events for this ticket
    const processEvents = await db
      .collection("process_events")
      .find({ request_id: ticket.request_id })
      .sort({ timestamp: 1 })
      .toArray();

    // Get tool logs for this ticket
    const toolLogs = await db
      .collection("tool_logs")
      .find({ request_id: ticket.request_id })
      .sort({ timestamp: 1 })
      .toArray();

    // Transform process events to audit format
    const audit = processEvents.map((event) => ({
      step: event.step,
      title: event.step
        .replace(/_/g, " ")
        .replace(/\b\w/g, (l) => l.toUpperCase()),
      message:
        event.detail?.message ||
        event.detail?.summary ||
        `Processed ${event.step}`,
      at: event.timestamp,
      status: event.status,
      detail: event.detail,
    }));

    // Transform tool logs to actions format
    const actions = toolLogs.map((log) => ({
      name: log.tool_name,
      at: log.timestamp,
      summary:
        log.output?.summary ||
        log.output?.message ||
        `Executed ${log.tool_name}`,
      status: log.status,
      detail: log.output,
    }));

    // Get evidence from RAG (if available in ticket)
    const evidence = ticket.evidence || [];

    // Assemble complete ticket
    const ticketOut = {
      ticket_id: ticket.ticket_id,
      title: ticket.original_message || ticket.masked_message || "Ticket",
      description:
        ticket.masked_message || ticket.original_message || "No description",
      created: ticket.created_at || new Date().toISOString(),
      customer_id: ticket.customer_id,
      category: ticket.category || "general",
      status: ticket.status || "Open",
      priority: ticket.priority || "medium",
      intent: ticket.intent,
      action: ticket.action,
      evidence,
      actions,
      audit,
      conversations: conversations,
      session_id: conversations[0]?.session_id,
    };

    return NextResponse.json({ ticket: ticketOut });
  } catch (err) {
    console.error("GET /api/admin/conversations/[id] error", err);
    return NextResponse.json(
      { error: "Failed to fetch conversation details" },
      { status: 500 }
    );
  }
}
