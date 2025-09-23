"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import Image from "next/image";

export default function Hero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 bg-tvs-dark">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(11,122,58,0.1),transparent_50%)]"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(15,76,129,0.1),transparent_50%)]"></div>
        <div className="absolute inset-0 bg-grid-white/[0.02] bg-[size:50px_50px]"></div>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left Column - Content */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="space-y-8"
          >
            <div className="space-y-6">
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className="text-4xl sm:text-5xl lg:text-6xl font-bold text-tvs-main leading-tight"
              >
                Agentic Resolution —{" "}
                <span className="text-tvs-green">TVS Credit</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.4 }}
                className="text-xl text-tvs-muted max-w-2xl"
              >
                AI-powered ticketing and resolution. Multilingual, inclusive,
                and proactive.
              </motion.p>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.6 }}
              className="flex flex-col sm:flex-row gap-4"
            >
              <Button
                asChild
                size="lg"
                className="bg-tvs-green hover:bg-tvs-green/90 text-white px-8 py-3 text-lg transition-colors"
              >
                <Link href="/demo">User Demo</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="border-tvs-blue text-tvs-blue hover:bg-tvs-blue hover:text-white px-8 py-3 text-lg transition-colors"
              >
                <Link href="/admin-demo">Admin Demo</Link>
              </Button>
            </motion.div>
          </motion.div>

          {/* Right Column - Phone Mock */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="relative flex justify-center lg:justify-end"
          >
            <div className="relative">
              {/* Glow Effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-tvs-green/20 to-tvs-blue/20 rounded-3xl blur-3xl scale-110"></div>

              {/* Phone Frame */}
              <div className="relative bg-tvs-card border border-white/10 rounded-3xl p-2 shadow-2xl">
                <div className="bg-black rounded-2xl overflow-hidden w-64 h-[500px] relative">
                  {/* Phone Screen Content */}
                  <div className="absolute inset-0 bg-gradient-to-b from-tvs-card to-tvs-dark">
                    {/* Chat Interface Mock */}
                    <div className="p-4 space-y-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-tvs-green rounded-full flex items-center justify-center">
                          <div className="w-4 h-4 bg-white rounded-full"></div>
                        </div>
                        <div className="text-tvs-main text-sm font-medium">
                          TVS Support
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="bg-tvs-card rounded-lg p-3 max-w-[80%]">
                          <p className="text-tvs-main text-sm">
                            Hello! I've detected an issue with your recent
                            payment. Let me help you resolve this.
                          </p>
                        </div>

                        <div className="bg-tvs-green rounded-lg p-3 max-w-[80%] ml-auto">
                          <p className="text-white text-sm">
                            Thank you! I was wondering about that.
                          </p>
                        </div>

                        <div className="bg-tvs-card rounded-lg p-3 max-w-[80%]">
                          <p className="text-tvs-main text-sm">
                            I've already processed a refund and updated your
                            account. You should see the changes within 24 hours.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
