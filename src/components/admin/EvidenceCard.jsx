"use client";
import React from "react";

export default function EvidenceCard({ evidence }) {
  return (
    <div className="p-4 border border-white/10 rounded bg-white/5 hover:bg-white/10 transition-colors">
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="font-semibold text-tvs-main">{evidence.title}</div>
          <div className="text-xs text-tvs-muted mt-1">
            {evidence.snippet || evidence.content}
          </div>
        </div>
        <div className="text-xs text-tvs-muted ml-3">
          <div className="bg-tvs-accent/20 text-tvs-accent px-2 py-1 rounded text-center">
            {Math.round((evidence.match || 0) * 100)}% match
          </div>
        </div>
      </div>
      <div className="text-xs text-tvs-muted mt-3 font-mono">
        {evidence.doc_id}
      </div>
    </div>
  );
}
