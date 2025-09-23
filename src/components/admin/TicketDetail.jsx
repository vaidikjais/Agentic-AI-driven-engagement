"use client";
import React, { useEffect, useState } from "react";
import EvidenceCard from "./EvidenceCard";
import AuditTrail from "./AuditTrail";

export default function TicketDetail({ ticketId, onActionComplete }) {
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!ticketId) return;
    fetchTicket(ticketId);
  }, [ticketId]);

  async function fetchTicket(id) {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/conversations/${encodeURIComponent(id)}`
      );
      const data = await res.json();
      setTicket(data.ticket || null);
    } catch (error) {
      console.error("Error fetching ticket:", error);
    } finally {
      setLoading(false);
    }
  }

  async function runAction(action) {
    if (!ticketId) return;
    setActionLoading(true);
    try {
      const res = await fetch(
        `/api/admin/tickets/${encodeURIComponent(ticketId)}/action`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );
      const d = await res.json();
      // refresh the ticket
      await fetchTicket(ticketId);
      if (onActionComplete) onActionComplete();
    } catch (error) {
      console.error("Error running action:", error);
    } finally {
      setActionLoading(false);
    }
  }

  if (!ticketId)
    return (
      <div className="text-tvs-muted text-center py-8">
        Select a ticket to view details.
      </div>
    );

  if (loading)
    return (
      <div className="text-tvs-muted text-center py-8">Loading ticket...</div>
    );

  if (!ticket)
    return (
      <div className="text-tvs-muted text-center py-8">Ticket not found</div>
    );

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-tvs-main">
            {ticket.ticket_id}
          </h2>
          <div className="text-sm text-tvs-muted mt-1">{ticket.title}</div>
          <div className="text-xs text-tvs-muted mt-2">
            Customer: {ticket.customer_id} | Category: {ticket.category}
          </div>
        </div>
        <div className="flex gap-2 items-center">
          <div className="text-sm text-tvs-muted">
            Created: {new Date(ticket.created).toLocaleString()}
          </div>
          <div
            className={`px-3 py-1 rounded-full text-sm font-medium ${
              ticket.status === "resolved"
                ? "bg-green-600 text-white"
                : ticket.status === "pending_approval"
                ? "bg-orange-500 text-white"
                : ticket.status === "open"
                ? "bg-blue-600 text-white"
                : ticket.status === "Resolved"
                ? "bg-green-600 text-white"
                : ticket.status === "Open"
                ? "bg-blue-600 text-white"
                : "bg-gray-500 text-white"
            }`}
          >
            {ticket.status}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h4 className="font-semibold mb-3 text-tvs-main">
            Conversation History
          </h4>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {(ticket.conversations || []).map((conv, idx) => (
              <div
                key={idx}
                className="p-3 bg-white/5 rounded border border-white/10"
              >
                <div className="flex justify-between items-start mb-2">
                  <span
                    className={`text-xs px-2 py-1 rounded ${
                      conv.role === "user"
                        ? "bg-tvs-blue text-white"
                        : "bg-tvs-green text-white"
                    }`}
                  >
                    {conv.role === "user" ? "User" : "Assistant"}
                  </span>
                  <span className="text-xs text-tvs-muted">
                    {new Date(conv.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="text-sm text-tvs-main">{conv.text_masked}</div>
              </div>
            ))}
            {(ticket.conversations || []).length === 0 && (
              <div className="text-tvs-muted text-center py-4">
                No conversation history available.
              </div>
            )}
          </div>
        </div>

        <div>
          <h4 className="font-semibold mb-3 text-tvs-main">
            Processing Details
          </h4>
          <div className="bg-white/5 p-4 rounded-lg border border-white/10">
            <div className="space-y-3">
              {ticket.intent && (
                <div className="flex justify-between">
                  <span className="text-sm text-tvs-muted">Intent:</span>
                  <span className="text-sm text-tvs-main font-medium">
                    {ticket.intent}
                  </span>
                </div>
              )}
              {ticket.action && (
                <div className="flex justify-between">
                  <span className="text-sm text-tvs-muted">Action:</span>
                  <span className="text-sm text-tvs-main font-medium">
                    {ticket.action}
                  </span>
                </div>
              )}
              {ticket.category && (
                <div className="flex justify-between">
                  <span className="text-sm text-tvs-muted">Category:</span>
                  <span className="text-sm text-tvs-main font-medium">
                    {ticket.category}
                  </span>
                </div>
              )}
              {ticket.session_id && (
                <div className="flex justify-between">
                  <span className="text-sm text-tvs-muted">Session:</span>
                  <span className="text-sm text-tvs-main font-mono">
                    {ticket.session_id.slice(-8)}
                  </span>
                </div>
              )}
            </div>

            {(ticket.actions || []).length > 0 && (
              <div className="mt-4 border-t border-white/10 pt-4">
                <h5 className="text-sm font-medium text-tvs-main mb-2">
                  Tool Executions
                </h5>
                <div className="space-y-2">
                  {(ticket.actions || []).map((a, i) => (
                    <div key={i} className="text-xs bg-white/5 p-2 rounded">
                      <div className="font-medium text-tvs-main">{a.name}</div>
                      <div className="text-tvs-muted">{a.summary}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Only show approve/reject buttons for tickets that require approval */}
            {ticket.requires_approval &&
              ticket.status === "pending_approval" && (
                <div className="mt-4 border-t border-white/10 pt-4">
                  <div className="flex gap-3">
                    <button
                      className="bg-tvs-green text-white px-4 py-2 rounded hover:bg-tvs-green/90 transition-colors disabled:opacity-50"
                      onClick={() => runAction("approve")}
                      disabled={actionLoading}
                    >
                      {actionLoading ? "Processing..." : "Approve"}
                    </button>
                    <button
                      className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 transition-colors disabled:opacity-50"
                      onClick={() => runAction("reject")}
                      disabled={actionLoading}
                    >
                      {actionLoading ? "Processing..." : "Reject"}
                    </button>
                  </div>
                  <div className="text-xs text-tvs-muted mt-2">
                    Approving will update the ticket state and add an audit
                    entry.
                  </div>
                </div>
              )}

            {/* Show status message for resolved tickets */}
            {ticket.status === "resolved" && (
              <div className="mt-4 border-t border-white/10 pt-4">
                <div className="text-sm text-tvs-green font-medium">
                  ✅ Ticket has been automatically resolved
                </div>
                <div className="text-xs text-tvs-muted mt-1">
                  This ticket was processed automatically and does not require
                  human intervention.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6">
        <h4 className="font-semibold mb-3 text-tvs-main">Audit Trail</h4>
        <AuditTrail events={ticket.audit || []} />
      </div>
    </div>
  );
}
