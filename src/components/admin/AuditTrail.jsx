"use client";
import React from "react";

export default function AuditTrail({ events = [] }) {
  if (!events.length)
    return (
      <div className="text-tvs-muted text-center py-8">
        No audit events yet.
      </div>
    );

  return (
    <div className="space-y-3">
      {events.map((ev, i) => (
        <div key={i} className="p-3 bg-white/5 rounded border border-white/10">
          <div className="flex justify-between items-top">
            <div className="flex-1">
              <div className="font-medium text-tvs-main">
                {ev.title || ev.step}
              </div>
              <div className="text-xs text-tvs-muted mt-1">{ev.message}</div>
            </div>
            <div className="text-xs text-tvs-muted ml-3">
              {ev.at ? new Date(ev.at).toLocaleString() : "Invalid Date"}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
