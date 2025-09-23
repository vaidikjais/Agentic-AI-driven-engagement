import { useEffect, useRef } from "react";
import MessageBubble from "./MessageBubble";

/**
 * Chat feed component that displays message bubbles
 * @param {Object} props - Component props
 * @param {Array} props.messages - Array of message objects
 * @param {boolean} props.isTyping - Whether agent is typing
 */
export default function ChatFeed({ messages = [], isTyping = false }) {
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {/* Welcome Message */}
      {messages.length === 0 && !isTyping && (
        <div className="text-center text-tvs-muted py-8">
          <div className="text-lg font-semibold mb-2">
            Welcome to TVS Credit Support
          </div>
          <div className="text-sm">
            I'm here to help you with your EMI, payments, and account queries.
            <br />
            How can I assist you today?
          </div>
        </div>
      )}

      {/* Messages */}
      {messages.map((message, index) => (
        <MessageBubble
          key={index}
          role={message.role}
          message={message.message}
          timestamp={message.timestamp}
          ticketId={message.ticketId}
          evidence={message.evidence}
        />
      ))}

      {/* Typing Indicator */}
      {isTyping && (
        <div className="flex justify-start mb-4">
          <div className="flex items-end gap-2">
            {/* Agent Avatar */}
            <div className="w-8 h-8 rounded-full bg-tvs-blue text-white flex items-center justify-center text-sm font-semibold">
              A
            </div>

            {/* Typing Bubble */}
            <div className="bg-tvs-card border border-gray-700 rounded-2xl rounded-bl-md px-4 py-2">
              <div className="flex items-center gap-1">
                <div className="flex gap-1">
                  <div
                    className="w-2 h-2 bg-tvs-muted rounded-full animate-bounce"
                    style={{ animationDelay: "0ms" }}
                  ></div>
                  <div
                    className="w-2 h-2 bg-tvs-muted rounded-full animate-bounce"
                    style={{ animationDelay: "150ms" }}
                  ></div>
                  <div
                    className="w-2 h-2 bg-tvs-muted rounded-full animate-bounce"
                    style={{ animationDelay: "300ms" }}
                  ></div>
                </div>
                <span className="text-xs text-tvs-muted ml-2">
                  Agent is typing...
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Scroll anchor */}
      <div ref={messagesEndRef} />
    </div>
  );
}
