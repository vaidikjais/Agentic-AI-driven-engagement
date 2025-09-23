import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Send, Loader2 } from "lucide-react";

/**
 * Chat composer component with quick actions
 * @param {Object} props - Component props
 * @param {Function} props.onSend - Callback when message is sent
 * @param {boolean} props.isLoading - Whether a message is being sent
 */
export default function Composer({ onSend, isLoading = false }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const quickActions = [
    { label: "OTP not received", text: "I did not receive the OTP" },
    {
      label: "Waiver/EMI change",
      text: "Please change my EMI amount and waive the late fee",
    },
  ];

  const handleSend = async () => {
    if (!message.trim() || isLoading) return;

    setError("");

    try {
      // Generate request ID
      const requestId = `req_${Date.now()}`;

      const payload = {
        request_id: requestId,
        customer_id: "CUST_DEMO_1",
        channel: "web",
        lang: "auto",
        text: message.trim(),
      };

      await onSend(payload);
      setMessage("");
    } catch (err) {
      setError(err.message || "Failed to send message");
    }
  };

  const handleQuickAction = (actionText) => {
    setMessage(actionText);
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="p-4">
      {/* Error Message */}
      {error && (
        <div className="mb-3 p-2 bg-red-900/20 border border-red-500/30 rounded text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Quick Actions */}
      <div className="mb-3 flex flex-wrap gap-2">
        {quickActions.map((action, index) => (
          <button
            key={index}
            onClick={() => handleQuickAction(action.text)}
            className="px-3 py-1 text-xs bg-blue-100 text-blue-600 border border-blue-200 rounded-full hover:bg-blue-200 transition-colors"
            disabled={isLoading}
          >
            {action.label}
          </button>
        ))}
      </div>

      {/* Message Input */}
      <div className="flex gap-2">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Type your message here..."
          className="flex-1 p-3 bg-white border border-gray-300 rounded-full text-gray-800 placeholder-gray-500 resize-none focus:outline-none focus:ring-2 focus:ring-tvs-green focus:border-transparent"
          rows={1}
          disabled={isLoading}
        />
        <Button
          onClick={handleSend}
          disabled={!message.trim() || isLoading}
          className="bg-tvs-green hover:bg-tvs-green/90 text-white w-12 h-12 rounded-full p-0"
        >
          {isLoading ? (
            <Loader2 size={20} className="animate-spin" />
          ) : (
            <Send size={20} />
          )}
        </Button>
      </div>

      {/* Character Count */}
      <div className="mt-2 text-xs text-gray-400 text-right">
        {message.length}/1000
      </div>
    </div>
  );
}
