"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Navbar() {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-transparent backdrop-blur-sm border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex-shrink-0">
            <Link href="/" className="text-xl font-bold text-tvs-main">
              TVS Agentic
            </Link>
          </div>

          {/* CTA Buttons */}
          <div className="flex items-center space-x-3">
            <Button
              asChild
              variant="outline"
              className="border-tvs-blue text-tvs-blue hover:bg-tvs-blue hover:text-white transition-colors"
            >
              <Link href="/admin-demo">Admin Demo</Link>
            </Button>
            <Button
              asChild
              className="bg-tvs-green hover:bg-tvs-green/90 text-white transition-colors"
            >
              <Link href="/chat">User Demo</Link>
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
}
