import { useState } from "react";
import {
  CheckCircle,
  Clock,
  XCircle,
  ChevronDown,
  ChevronRight,
  Shield,
  Globe,
  Brain,
  Gavel,
  Wrench,
  FileText,
  Ticket,
  Send,
  Search,
  HelpCircle,
  MessageCircle,
} from "lucide-react";

/**
 * Process timeline component that displays backend processing steps
 * @param {Object} props - Component props
 * @param {Array} props.events - Array of process events
 * @param {boolean} props.loading - Whether events are loading
 * @param {string} props.error - Error message if any
 */
export default function ProcessTimeline({
  events = [],
  loading = false,
  error = null,
}) {
  const [expandedEvents, setExpandedEvents] = useState(new Set());

  // Step name mapping for friendly display
  const stepNames = {
    pii_masked: "PII Masking",
    translation: "Translation",
    rag_retrieval: "RAG Retrieved",
    ai_classification: "Intent Detected",
    entity_check: "Entity Check",
    decision_making: "Decision Making",
    tool_execution: "Tool Execution",
    processing_complete: "Processing Complete",
    saved_ticket: "Ticket Created",
    final_response_sent: "Response Sent",
    clarification_requested: "Clarification Requested",
    clarification_received: "Clarification Received",
  };

  // Step icons mapping
  const stepIcons = {
    pii_masked: Shield,
    translation: Globe,
    rag_retrieval: FileText,
    ai_classification: Brain,
    entity_check: Search,
    decision_making: Gavel,
    tool_execution: Wrench,
    processing_complete: CheckCircle,
    saved_ticket: Ticket,
    final_response_sent: Send,
    clarification_requested: HelpCircle,
    clarification_received: MessageCircle,
  };

  // Status icons
  const getStatusIcon = (status) => {
    switch (status) {
      case "success":
        return <CheckCircle size={16} className="text-green-500" />;
      case "error":
        return <XCircle size={16} className="text-red-500" />;
      case "in_progress":
        return <Clock size={16} className="text-yellow-500 animate-spin" />;
      default:
        return <Clock size={16} className="text-tvs-muted" />;
    }
  };

  // Redact sensitive information
  const redactSensitiveData = (text) => {
    if (typeof text !== "string") return text;

    // Redact patterns that look like unmasked PII or secrets
    return text
      .replace(/sk-[a-zA-Z0-9]{20,}/g, "[REDACTED_API_KEY]")
      .replace(/AKIA[0-9A-Z]{16}/g, "[REDACTED_ACCESS_KEY]")
      .replace(/password["\s]*[:=]["\s]*[^"\s,}]+/gi, "password: [REDACTED]")
      .replace(/token["\s]*[:=]["\s]*[^"\s,}]+/gi, "token: [REDACTED]")
      .replace(/\b\d{10,}\b/g, "[REDACTED_NUMBER]") // Long numbers
      .replace(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, "[REDACTED_PAN]") // PAN pattern
      .replace(
        /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
        "[REDACTED_EMAIL]"
      );
  };

  const toggleExpanded = (eventIndex) => {
    const newExpanded = new Set(expandedEvents);
    if (newExpanded.has(eventIndex)) {
      newExpanded.delete(eventIndex);
    } else {
      newExpanded.add(eventIndex);
    }
    setExpandedEvents(newExpanded);
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  };

  const getMaskedSnippet = (event) => {
    const detail = event.detail || {};

    // Look for masked text in various fields
    if (detail.maskedText) return detail.maskedText;
    if (detail.masked_en) return detail.masked_en;
    if (detail.args_masked) return detail.args_masked;
    if (detail.tokens_found) return `Found ${detail.tokens_found} PII tokens`;
    if (detail.documents_retrieved)
      return `Retrieved ${detail.documents_retrieved} documents`;
    if (detail.intent)
      return `Intent: ${detail.intent} (${Math.round(
        (detail.confidence || 0) * 100
      )}%)`;
    if (detail.tools_executed) return `Executed ${detail.tools_executed} tools`;

    return "Processing...";
  };

  if (error) {
    return (
      <div className="p-4 text-center text-red-400">
        <XCircle size={24} className="mx-auto mb-2" />
        <div className="text-sm">Error loading events</div>
        <div className="text-xs text-tvs-muted mt-1">{error}</div>
      </div>
    );
  }

  if (loading && events.length === 0) {
    return (
      <div className="p-4 text-center text-tvs-muted">
        <Clock size={24} className="mx-auto mb-2 animate-spin" />
        <div className="text-sm">Loading process events...</div>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="p-4 text-center text-tvs-muted">
        <FileText size={24} className="mx-auto mb-2" />
        <div className="text-sm">No events yet</div>
        <div className="text-xs mt-1">Process events will appear here</div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-4 space-y-3">
        {events.map((event, index) => {
          const StepIcon = stepIcons[event.step] || FileText;
          const isExpanded = expandedEvents.has(index);
          const maskedSnippet = getMaskedSnippet(event);

          return (
            <div
              key={index}
              className="border border-gray-700 rounded-lg p-3 bg-tvs-dark"
            >
              {/* Event Header */}
              <div
                className="flex items-center justify-between cursor-pointer"
                onClick={() => toggleExpanded(index)}
              >
                <div className="flex items-center gap-3">
                  <StepIcon size={20} className="text-tvs-accent" />
                  <div>
                    <div className="text-sm font-medium text-tvs-main">
                      {stepNames[event.step] || event.step}
                    </div>
                    <div className="text-xs text-tvs-muted">
                      {formatTimestamp(event.ts)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {getStatusIcon(event.status)}
                  {isExpanded ? (
                    <ChevronDown size={16} />
                  ) : (
                    <ChevronRight size={16} />
                  )}
                </div>
              </div>

              {/* Event Content */}
              <div className="mt-2 text-xs text-tvs-muted">
                {redactSensitiveData(maskedSnippet)}
              </div>

              {/* Evidence Documents */}
              {event.detail?.docs && event.detail.docs.length > 0 && (
                <div className="mt-2">
                  <div className="text-xs text-tvs-accent font-medium mb-1">
                    Evidence:
                  </div>
                  <div className="space-y-1">
                    {event.detail.docs.map((doc, docIndex) => (
                      <div
                        key={docIndex}
                        className="text-xs text-tvs-muted bg-tvs-card p-2 rounded"
                      >
                        <div className="font-medium">
                          {doc.title || doc.doc_id}
                        </div>
                        {doc.snippet && (
                          <div className="mt-1 opacity-75">
                            {redactSensitiveData(doc.snippet.substring(0, 100))}
                            ...
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Expanded JSON View */}
              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-gray-700">
                  <div className="text-xs text-tvs-accent font-medium mb-2">
                    Full Details:
                  </div>
                  <pre className="text-xs text-tvs-muted bg-black/20 p-2 rounded overflow-x-auto">
                    {redactSensitiveData(JSON.stringify(event.detail, null, 2))}
                  </pre>
                </div>
              )}
            </div>
          );
        })}

        {/* Loading indicator for new events */}
        {loading && events.length > 0 && (
          <div className="text-center text-tvs-muted py-2">
            <Clock size={16} className="mx-auto animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
}
