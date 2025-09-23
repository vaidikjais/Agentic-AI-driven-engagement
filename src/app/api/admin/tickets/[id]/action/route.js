import { NextResponse } from "next/server";
import { getDb } from "../../../../../../lib/mongoClient.js";

export async function POST(req, { params }) {
  try {
    const ticketId = params.id;
    const body = await req.json();
    const action = body?.action;

    if (!action) {
      return NextResponse.json({ error: "Missing action" }, { status: 400 });
    }

    const db = await getDb();
    const now = new Date().toISOString();

    // Create audit entry
    const auditEntry = {
      step: `admin_action_${action}`,
      message: `Admin performed ${action} action`,
      at: now,
      actor: "admin_demo",
      status: "success",
    };

    // Create action entry
    const actionEntry = {
      name: action,
      at: now,
      summary: `Admin ${action}ed the ticket`,
      status: "success",
    };

    // Update ticket status and append audit/actions
    const update = {};
    if (action === "approve") {
      update.$set = {
        status: "Resolved",
        resolved_at: now,
        updated_at: now,
      };
    } else if (action === "reject") {
      update.$set = {
        status: "Needs Review",
        updated_at: now,
      };
    } else {
      update.$set = {
        status: "Updated",
        updated_at: now,
      };
    }

    update.$push = {
      audit: auditEntry,
      actions: actionEntry,
    };

    const result = await db
      .collection("tickets")
      .updateOne({ ticket_id: ticketId }, update, { upsert: false });

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      auditEntry,
      actionEntry,
      message: `Ticket ${action}ed successfully`,
    });
  } catch (err) {
    console.error("POST /api/admin/tickets/[id]/action error", err);
    return NextResponse.json(
      { error: "Failed to process action" },
      { status: 500 }
    );
  }
}
