"use client";
import React from "react";

function Badge({ children, className }) {
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded-full text-xs ${className}`}
    >
      {children}
    </span>
  );
}

export default function TicketList({
  tickets = [],
  selectedId,
  onSelect,
  loading,
}) {
  if (loading)
    return <div className="text-sm text-tvs-muted">Loading tickets...</div>;

  return (
    <div>
      {tickets.map((t) => {
        const isSelected = selectedId === t.ticket_id;
        return (
          <div
            key={t.ticket_id}
            onClick={() => onSelect(t.ticket_id)}
            className={`p-4 mb-3 rounded-md cursor-pointer transition-all duration-200 ${
              isSelected
                ? "bg-tvs-accent/20 border border-tvs-accent shadow-md"
                : "bg-white/5 hover:bg-white/10 border border-transparent"
            }`}
          >
            <div className="flex justify-between items-start">
              <div>
                <div className="font-semibold text-tvs-main">{t.title}</div>
                <div className="text-xs text-tvs-muted mt-1">
                  {t.description}
                </div>
                <div className="text-xs text-tvs-muted mt-2">
                  <strong>Customer:</strong> {t.customer_id}
                </div>
              </div>
              <div className="text-right">
                <Badge
                  className={
                    t.status === "resolved"
                      ? "bg-green-600 text-white"
                      : t.status === "pending_approval"
                      ? "bg-orange-500 text-white"
                      : t.status === "open"
                      ? "bg-blue-600 text-white"
                      : t.status === "Resolved"
                      ? "bg-green-600 text-white"
                      : t.status === "Open"
                      ? "bg-blue-600 text-white"
                      : "bg-gray-500 text-white"
                  }
                >
                  {t.status}
                </Badge>
                <div className="text-xs text-tvs-muted mt-2">
                  {new Date(t.created).toLocaleDateString()}
                </div>
              </div>
            </div>
            <div className="mt-3 text-xs text-tvs-muted">
              <span className="mr-2">
                Priority:{" "}
                <strong className="text-tvs-main">
                  {t.priority || "medium"}
                </strong>
              </span>
              {t.conversation_count && (
                <span>
                  Messages:{" "}
                  <strong className="text-tvs-main">
                    {t.conversation_count}
                  </strong>
                </span>
              )}
            </div>
          </div>
        );
      })}
      {tickets.length === 0 && (
        <div className="text-sm text-tvs-muted text-center py-8">
          No demo tickets found. Run seeding script to populate tickets.
        </div>
      )}
    </div>
  );
}
