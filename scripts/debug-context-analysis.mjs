#!/usr/bin/env node

/**
 * Debug script to analyze context detection issues
 */

import "../src/env.mjs";
import { analyzeConversationContext } from "../src/lib/decisionMaker.mjs";

function debugContextAnalysis() {
  console.log("🔍 Debugging Context Analysis");
  console.log("=============================");

  // Test 1: OTP scenario context
  console.log("\n1. Testing OTP scenario context...");
  const otpContext = `Recent messages:
user: I didn't receive OTP
assistant: I understand you didn't receive the OTP. To send you a new one, I need your registered mobile number. Could you please provide your phone number? For example, you can say 'My phone number is 9876543210'. Once you provide this, I'll immediately generate and send a new OTP to your number.
user: My phone number is 9876543210`;

  const otpAnalysis = analyzeConversationContext(otpContext);
  console.log("OTP Context Analysis:", JSON.stringify(otpAnalysis, null, 2));
  console.log("OTP Context (lowercase):", otpContext.toLowerCase());

  // Test 2: Payment scenario context
  console.log("\n2. Testing Payment scenario context...");
  const paymentContext = `Recent messages:
user: My payment failed
assistant: I understand your payment failed and I'd like to help you resolve this. To assist you better, I need a bit more information. Could you please provide your transaction ID and the amount? For example, you can say 'My transaction ID is TXN123456 and the amount is ₹1500'. Once I have these details, I can check the status and help you retry the payment.
user: TXN123456 and ₹1500`;

  const paymentAnalysis = analyzeConversationContext(paymentContext);
  console.log("Payment Context Analysis:", JSON.stringify(paymentAnalysis, null, 2));

  // Test 3: Generic context
  console.log("\n3. Testing generic context...");
  const genericContext = `Recent messages:
user: I need help
assistant: I'm here to help! However, I need a bit more information to assist you better. Could you please tell me specifically what you need help with? For example, are you having issues with payments, OTP, EMI, or something else? Once you provide more details, I'll be able to guide you through the solution.`;

  const genericAnalysis = analyzeConversationContext(genericContext);
  console.log("Generic Context Analysis:", JSON.stringify(genericAnalysis, null, 2));
}

// Run the debug
if (import.meta.url === `file://${process.argv[1]}`) {
  debugContextAnalysis();
}

export { debugContextAnalysis };
