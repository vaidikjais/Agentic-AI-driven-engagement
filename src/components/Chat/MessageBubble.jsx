import { CheckCircle, FileText, Ticket } from "lucide-react";

/**
 * Message bubble component for chat feed
 * @param {Object} props - Component props
 * @param {string} props.role - 'user' or 'agent'
 * @param {string} props.message - Message content
 * @param {string} props.timestamp - ISO timestamp
 * @param {string} props.ticketId - Optional ticket ID
 * @param {Array} props.evidence - Optional evidence documents
 */
export default function MessageBubble({
  role,
  message,
  timestamp,
  ticketId,
  evidence = [],
}) {
  const isUser = role === "user";
  const isAgent = role === "agent";

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-2`}>
      <div
        className={`flex max-w-[80%] ${
          isUser ? "flex-row-reverse" : "flex-row"
        } items-end gap-1`}
      >
        {/* Avatar */}
        <div
          className={`
          w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold
          ${isUser ? "bg-tvs-green text-white" : "bg-gray-500 text-white"}
        `}
        >
          {isUser ? "U" : "A"}
        </div>

        {/* Message Bubble */}
        <div
          className={`
          rounded-2xl px-3 py-2 max-w-full shadow-sm
          ${
            isUser
              ? "bg-tvs-green text-white rounded-br-sm"
              : "bg-gray-100 text-gray-800 rounded-bl-sm"
          }
        `}
        >
          {/* Message Content */}
          <div className="text-sm leading-relaxed whitespace-pre-wrap">
            {message}
          </div>

          {/* Evidence Badge */}
          {evidence.length > 0 && (
            <div className="mt-2 flex items-center gap-1 text-xs opacity-75">
              <FileText size={12} />
              <span>
                {evidence.length} evidence doc{evidence.length !== 1 ? "s" : ""}
              </span>
            </div>
          )}

          {/* Ticket Badge */}
          {ticketId && (
            <div className="mt-2 flex items-center gap-1 text-xs opacity-75">
              <Ticket size={12} />
              <span>Ticket: {ticketId}</span>
            </div>
          )}

          {/* Timestamp */}
          <div
            className={`
            text-xs mt-1 opacity-70
            ${isUser ? "text-right" : "text-left"}
          `}
          >
            {formatTime(timestamp)}
          </div>
        </div>

        {/* Status Icon for Agent Messages */}
        {isAgent && (
          <div className="text-tvs-green">
            <CheckCircle size={16} />
          </div>
        )}
      </div>
    </div>
  );
}
