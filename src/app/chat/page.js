"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import SplitLayout from "@/components/Layout/SplitLayout";
import ChatFeed from "@/components/Chat/ChatFeed";
import Composer from "@/components/Chat/Composer";
import ProcessTimeline from "@/components/Process/ProcessTimeline";
import { useProcessPoll } from "@/lib/hooks/useProcessPoll";
import { ArrowLeft, Zap, User, RotateCcw } from "lucide-react";

export default function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [currentRequestId, setCurrentRequestId] = useState(null);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [demoUser, setDemoUser] = useState(null);

  const router = useRouter();
  const searchParams = useSearchParams();

  // Initialize demo user and session from localStorage
  useEffect(() => {
    const demoUserData = localStorage.getItem("tvs_demo_user");
    const sessionData = localStorage.getItem("tvs_session_id");

    if (demoUserData) {
      try {
        const userData = JSON.parse(demoUserData);
        setDemoUser(userData);
      } catch (error) {
        console.error("Error parsing demo user from localStorage:", error);
      }
    }

    if (sessionData) {
      setCurrentSessionId(sessionData);
    }
  }, []);

  // Poll process events for the current request
  const {
    events,
    loading: eventsLoading,
    error: eventsError,
  } = useProcessPoll(currentRequestId);

  const handleSendMessage = useCallback(
    async (payload) => {
      setIsLoading(true);
      setIsTyping(true);

      try {
        // Add user message to chat
        const userMessage = {
          role: "user",
          message: payload.text,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, userMessage]);

        // Add userId and sessionId to payload if demo user is active
        const requestPayload = {
          ...payload,
          ...(demoUser && { userId: demoUser.userId }),
          ...(currentSessionId && { sessionId: currentSessionId }),
        };

        // Send to backend with demo user header
        const headers = {
          "Content-Type": "application/json",
        };

        if (demoUser) {
          headers["x-demo-user-id"] = demoUser.userId;
        }

        const response = await fetch("/api/message", {
          method: "POST",
          headers,
          body: JSON.stringify(requestPayload),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const result = await response.json();

        // Update request ID and session ID for polling
        setCurrentRequestId(result.request_id);
        if (result.session_id) {
          setCurrentSessionId(result.session_id);
          localStorage.setItem("tvs_session_id", result.session_id);
        }

        // Add agent response
        if (result.user_message) {
          const agentMessage = {
            role: "agent",
            message: result.user_message,
            timestamp: new Date().toISOString(),
            ticketId: result.ticket_id,
          };
          setMessages((prev) => [...prev, agentMessage]);
        }

        // Add clarification message if present
        if (result.clarification_message) {
          const clarificationMessage = {
            role: "agent",
            message: result.clarification_message,
            timestamp: new Date().toISOString(),
            isClarification: true,
          };
          setMessages((prev) => [...prev, clarificationMessage]);
        }

        setIsTyping(false);
      } catch (error) {
        console.error("Error sending message:", error);
        setIsTyping(false);

        // Add error message
        const errorMessage = {
          role: "agent",
          message:
            "Sorry, I encountered an error processing your request. Please try again.",
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errorMessage]);

        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [demoUser]
  );

  const chatContent = (
    <div className="flex flex-col h-full bg-slate-900">
      {/* Chat Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/" className="text-slate-400 hover:text-white">
              <ArrowLeft size={16} />
            </Link>
          </Button>
          <div>
            <h1 className="text-lg font-semibold text-white">
              TVS Credit Support
            </h1>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <span className="text-xs text-slate-400">Online</span>
              {process.env.NEXT_PUBLIC_MOCK_MODE === "true" && (
                <Badge variant="secondary" className="text-xs">
                  <Zap size={12} className="mr-1" />
                  Mock Mode
                </Badge>
              )}
              {demoUser && (
                <Badge
                  variant="outline"
                  className="text-xs border-tvs-green/50 text-tvs-green"
                >
                  <User size={12} className="mr-1" />
                  Acting as {demoUser.userName}
                </Badge>
              )}
            </div>
          </div>
        </div>
        {demoUser && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                localStorage.removeItem("tvs_demo_user");
                localStorage.removeItem("tvs_session_id");
                setDemoUser(null);
                setCurrentSessionId(null);
                setMessages([]);
                setCurrentRequestId(null);
                router.push("/demo");
              }}
              className="text-xs"
            >
              <RotateCcw size={12} className="mr-1" />
              Switch User
            </Button>
          </div>
        )}
      </div>

      {/* Chat Feed */}
      <div className="flex-1 overflow-y-auto bg-slate-900">
        <ChatFeed messages={messages} isTyping={isTyping} />
      </div>

      {/* Composer */}
      <div className="bg-slate-800 border-t border-slate-700">
        <Composer onSend={handleSendMessage} isLoading={isLoading} />
      </div>
    </div>
  );

  const processContent = (
    <div className="flex flex-col h-full">
      {/* Process Header */}
      <div className="p-4 border-b border-gray-700 bg-tvs-card">
        <h2 className="text-lg font-semibold text-tvs-main">
          Process Timeline
        </h2>
        <p className="text-xs text-tvs-muted mt-1">
          Real-time view of request processing
        </p>
      </div>

      {/* Process Timeline */}
      <ProcessTimeline
        events={events}
        loading={eventsLoading}
        error={eventsError}
      />
    </div>
  );

  return (
    <SplitLayout
      left={chatContent}
      right={processContent}
      leftTitle="TVS Credit Support"
      rightTitle="Process Timeline"
    />
  );
}
