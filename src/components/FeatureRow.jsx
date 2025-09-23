"use client";

import { motion } from "framer-motion";
import { Zap, Globe, Shield } from "lucide-react";

const features = [
  {
    icon: Zap,
    title: "Proactive",
    description: "Resolves issues before they escalate.",
  },
  {
    icon: Globe,
    title: "Inclusive",
    description: "Supports English, Hindi, Tamil, Telugu, SMS.",
  },
  {
    icon: Shield,
    title: "Transparent",
    description: "Every action backed by evidence & audit logs.",
  },
];

export default function FeatureRow() {
  return (
    <section className="py-16 bg-tvs-card/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: index * 0.1 }}
              viewport={{ once: true }}
              className="text-center space-y-4"
            >
              <div className="flex justify-center">
                <div className="w-12 h-12 bg-tvs-green/10 rounded-lg flex items-center justify-center">
                  <feature.icon className="w-6 h-6 text-tvs-green" />
                </div>
              </div>
              <h3 className="text-lg font-semibold text-tvs-main">
                {feature.title}
              </h3>
              <p className="text-tvs-muted text-sm max-w-xs mx-auto">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
