import { NextResponse } from "next/server";
import { getDb } from "../../../../../lib/mongoClient.js";
import RAGClient from "../../../../../lib/ragClient.mjs";

export async function GET(req, { params }) {
  try {
    const ticketId = params.id;
    const db = await getDb();
    const ticket = await db
      .collection("tickets")
      .findOne({ ticket_id: ticketId }, { projection: { _id: 0 } });

    if (!ticket) {
      return NextResponse.json({ ticket: null }, { status: 404 });
    }

    // Enrich with RAG evidence (SOPs) if none stored
    let evidence = ticket.evidence || [];
    if (evidence.length === 0) {
      try {
        const rag = new RAGClient();
        await rag.initialize();
        const embQuery =
          (ticket.original_message || ticket.title || "") +
          " " +
          (ticket.masked_message || "");

        // Use mock embedding if AI not available
        const embedding = await rag.retrieve(embQuery, 3);

        // Transform results
        evidence = (embedding || []).map((r) => ({
          doc_id: r.doc_id,
          title: r.title,
          snippet: r.snippet,
          match: r.score || 0.8,
          content: r.snippet,
        }));
      } catch (e) {
        console.warn("RAG evidence error", e.message || e);
        // Fallback mock evidence
        evidence = [
          {
            doc_id: "sop_payment_001",
            title: "Payment Processing Standard Operating Procedure",
            snippet:
              "Standard operating procedure for processing customer payments and handling payment failures.",
            match: 0.85,
            content:
              "Standard operating procedure for processing customer payments and handling payment failures. When a payment fails, first verify the customer's account status, check for sufficient funds, and attempt retry.",
          },
          {
            doc_id: "sop_emi_002",
            title: "EMI Management Guidelines",
            snippet:
              "Guidelines for EMI calculations, modifications, and customer support procedures.",
            match: 0.78,
            content:
              "Guidelines for EMI calculations, modifications, and customer support procedures. EMI amounts are calculated based on principal, interest rate, and tenure.",
          },
        ];
      }
    }

    // Get process events for audit trail
    const processEvents = await db
      .collection("process_events")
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
    }));

    // Get tool logs for actions
    const toolLogs = await db
      .collection("tool_logs")
      .find({ request_id: ticket.request_id })
      .sort({ timestamp: 1 })
      .toArray();

    const actions = toolLogs.map((log) => ({
      name: log.tool_name,
      at: log.timestamp,
      summary:
        log.output?.summary ||
        log.output?.message ||
        `Executed ${log.tool_name}`,
      status: log.status,
    }));

    // Assemble complete ticket
    const ticketOut = {
      ticket_id: ticket.ticket_id,
      title: ticket.original_message || ticket.title || "Untitled Ticket",
      description:
        ticket.masked_message ||
        ticket.original_message ||
        ticket.title ||
        "No description available",
      created: ticket.created_at || ticket.created || new Date().toISOString(),
      customer_id: ticket.customer_id || "Unknown",
      category: ticket.category || "general",
      confidence: ticket.confidence || 0.9,
      status: ticket.status || "Open",
      priority: ticket.priority || "medium",
      evidence,
      actions,
      audit,
    };

    return NextResponse.json({ ticket: ticketOut });
  } catch (err) {
    console.error("GET /api/admin/tickets/[id] error", err);
    return NextResponse.json(
      { error: "Failed to fetch ticket" },
      { status: 500 }
    );
  }
}
