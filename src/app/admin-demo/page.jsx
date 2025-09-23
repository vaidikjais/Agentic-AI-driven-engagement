"use client";

import React, { useEffect, useState } from "react";
import TicketList from "../../components/admin/TicketList";
import TicketDetail from "../../components/admin/TicketDetail";

export default function AdminDemoPage() {
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  async function fetchTickets() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/conversations");
      const data = await res.json();
      setTickets(data.tickets || []);
      setLoading(false);
      if (!selected && data.tickets && data.tickets.length > 0) {
        setSelected(data.tickets[0].ticket_id);
      }
    } catch (error) {
      console.error("Error fetching conversations:", error);
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchTickets();
  }, []);

  return (
    <div className="min-h-screen bg-tvs-dark text-tvs-main">
      <div className="max-w-[1400px] mx-auto px-6 py-6 grid grid-cols-12 gap-6">
        {/* left list */}
        <div className="col-span-4 bg-tvs-card rounded-lg p-4 shadow-sm border border-white/10">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-lg font-semibold text-tvs-main">
              Operations Dashboard
            </h3>
            <button
              onClick={fetchTickets}
              className="text-xs text-tvs-muted hover:text-tvs-main transition-colors"
              disabled={loading}
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
          <TicketList
            tickets={tickets}
            selectedId={selected}
            onSelect={(id) => setSelected(id)}
            refresh={fetchTickets}
            loading={loading}
          />
        </div>

        {/* right detail */}
        <div className="col-span-8 bg-tvs-card rounded-lg p-6 border border-white/10">
          <TicketDetail ticketId={selected} onActionComplete={fetchTickets} />
        </div>
      </div>
    </div>
  );
}
