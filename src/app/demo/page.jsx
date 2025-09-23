"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, MessageCircle, Globe, Phone } from "lucide-react";

export default function DemoPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const router = useRouter();

  useEffect(() => {
    fetchDemoUsers();
  }, []);

  const fetchDemoUsers = async () => {
    try {
      const response = await fetch("/api/demo/users");
      if (!response.ok) {
        throw new Error("Failed to fetch demo users");
      }
      const data = await response.json();
      setUsers(data.users);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUserSelect = (userId, userName) => {
    // Save to localStorage
    localStorage.setItem(
      "tvs_demo_user",
      JSON.stringify({
        userId,
        userName,
        timestamp: Date.now(),
      })
    );

    // Navigate to chat
    router.push("/chat");
  };

  const getLanguageFlag = (lang) => {
    const flags = {
      hi: "🇮🇳",
      en: "🇺🇸",
      ta: "🇮🇳",
      te: "🇮🇳",
    };
    return flags[lang] || "🌐";
  };

  const getLanguageName = (lang) => {
    const names = {
      hi: "Hindi",
      en: "English",
      ta: "Tamil",
      te: "Telugu",
    };
    return names[lang] || lang;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-tvs-green mx-auto mb-4"></div>
          <p className="text-slate-300">Loading demo users...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-400 mb-4">⚠️</div>
          <p className="text-slate-300 mb-4">Error loading demo users</p>
          <p className="text-slate-400 text-sm">{error}</p>
          <Button onClick={fetchDemoUsers} className="mt-4" variant="outline">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-12">
          <div className="flex items-center justify-center mb-4">
            <Users className="h-8 w-8 text-tvs-green mr-3" />
            <h1 className="text-3xl font-bold text-white">
              Demo User Selection
            </h1>
          </div>
          <p className="text-slate-300 text-lg max-w-2xl mx-auto">
            Select a demo user to start a chat session. Each user has different
            preferences and transaction history.
          </p>
          <div className="mt-4">
            <Badge
              variant="outline"
              className="text-slate-400 border-slate-600"
            >
              <MessageCircle className="h-3 w-3 mr-1" />
              This demo uses three seeded users. In real world, WhatsApp
              sessions are mapped by phone.
            </Badge>
          </div>
        </div>

        {/* User Cards */}
        <div className="grid md:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {users.map((user) => (
            <Card
              key={user.user_id}
              className="bg-slate-800/50 border-slate-700 hover:border-tvs-green/50 transition-all duration-300 hover:shadow-lg hover:shadow-tvs-green/10"
            >
              <CardHeader className="text-center pb-4">
                <div className="w-16 h-16 bg-gradient-to-br from-tvs-green to-tvs-blue rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl font-bold text-white">
                    {user.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </span>
                </div>
                <CardTitle className="text-xl text-white">
                  {user.name}
                </CardTitle>
                <div className="flex items-center justify-center gap-2 text-slate-400">
                  <Phone className="h-4 w-4" />
                  <span className="text-sm">{user.phone_masked}</span>
                </div>
              </CardHeader>
              <CardContent className="text-center">
                <div className="flex items-center justify-center gap-2 mb-6">
                  <Globe className="h-4 w-4 text-slate-400" />
                  <span className="text-slate-300">
                    {getLanguageFlag(user.preferred_lang)}{" "}
                    {getLanguageName(user.preferred_lang)}
                  </span>
                </div>
                <Button
                  onClick={() => handleUserSelect(user.user_id, user.name)}
                  className="w-full bg-tvs-green hover:bg-tvs-green/90 text-white"
                >
                  <MessageCircle className="h-4 w-4 mr-2" />
                  Start Chat as {user.name}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Footer */}
        <div className="text-center mt-12">
          <p className="text-slate-400 text-sm">
            Each user has different transaction history and preferences for
            testing various scenarios.
          </p>
        </div>
      </div>
    </div>
  );
}
