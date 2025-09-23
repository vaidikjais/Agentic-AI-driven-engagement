/**
 * Demo Data Seeding Script for TVS Credit Agentic Ticketing
 *
 * Seeds SOPs, demo tickets, and sample data into MongoDB and Qdrant.
 */

import "../src/env.mjs";
import mongoClient from "../src/lib/mongoClient.js";
import RAGClient from "../src/lib/rag.js";

async function seedDemoData() {
  console.log("🌱 Starting demo data seeding...");

  try {
    // Connect to MongoDB
    await mongoClient.connect();
    console.log("✅ Connected to MongoDB");

    // Initialize RAG client
    const ragClient = new RAGClient();
    console.log("✅ Initialized RAG client");

    // Seed SOPs and knowledge base
    await seedSOPs(ragClient);

    // Seed demo tickets
    await seedDemoTickets();

    // Seed process events
    await seedProcessEvents();

    console.log("🎉 Demo data seeding completed successfully!");
  } catch (error) {
    console.error("❌ Demo data seeding failed:", error);
    process.exit(1);
  } finally {
    await mongoClient.close();
  }
}

/**
 * Seed SOPs and knowledge base documents
 */
async function seedSOPs(ragClient) {
  console.log("📚 Seeding SOPs and knowledge base...");

  const sops = [
    {
      id: "sop_payment_001",
      title: "Payment Processing Standard Operating Procedure",
      content: `Payment Processing SOP for TVS Credit

1. Payment Collection Process:
   - All EMI payments are due on the 1st of each month
   - Grace period of 3 days is provided
   - Late fees of ₹500 apply after grace period
   - Multiple payment methods accepted: UPI, NEFT, RTGS, Cheque

2. Payment Failure Handling:
   - First failure: SMS notification to customer
   - Second failure: Phone call from customer service
   - Third failure: Account flagged for manual review
   - After 3 failures: Account may be marked as NPA

3. Payment Retry Process:
   - Automatic retry after 24 hours for failed payments
   - Customer can manually retry through app/web portal
   - Maximum 3 retry attempts per payment cycle
   - Each retry attempt is logged for audit purposes

4. Refund Processing:
   - Refunds require manager approval for amounts > ₹10,000
   - Processing time: 3-5 business days
   - Refund method: Original payment method preferred
   - Customer notification sent upon refund initiation

5. Dispute Resolution:
   - Payment disputes must be raised within 30 days
   - Evidence collection: Bank statements, payment receipts
   - Resolution timeline: 7-10 business days
   - Escalation to senior management for complex cases`,
      category: "payment",
    },
    {
      id: "sop_emi_002",
      title: "EMI Management and Modification Guidelines",
      content: `EMI Management Guidelines for TVS Credit

1. EMI Calculation:
   - Principal amount + Interest + Processing fees
   - Interest rate varies by customer profile and loan amount
   - Processing fee: 1% of loan amount (minimum ₹500)
   - EMI calculated using reducing balance method

2. EMI Modification Requests:
   - Tenure extension: Maximum 2 years additional
   - Amount increase: Subject to credit assessment
   - Prepayment: Allowed with 2% prepayment charges
   - Moratorium: Available for medical emergencies

3. EMI Holiday/Deferment:
   - Maximum 3 months deferment per year
   - Interest continues to accrue during deferment
   - Customer must provide valid reason and documentation
   - Approval required from credit team

4. EMI Default Management:
   - 1-7 days: SMS reminders
   - 8-15 days: Phone calls and email notifications
   - 16-30 days: Field visit and legal notice
   - 30+ days: Account recovery process initiated

5. Customer Communication:
   - EMI due date reminders: 3 days before due date
   - Payment confirmation: Within 2 hours of successful payment
   - Failure notifications: Within 1 hour of payment failure
   - All communications logged in customer interaction system`,
      category: "emi",
    },
    {
      id: "sop_refund_003",
      title: "Refund Processing Policy and Procedures",
      content: `Refund Processing Policy for TVS Credit

1. Refund Eligibility:
   - Processing fee refunds: Within 7 days of loan disbursement
   - EMI refunds: Only for duplicate payments or system errors
   - Prepayment refunds: Excess amount after loan closure
   - Insurance refunds: Subject to policy terms and conditions

2. Refund Request Process:
   - Customer must submit written request with supporting documents
   - Request must include: Customer ID, transaction details, reason for refund
   - Processing time: 3-5 business days for standard refunds
   - Complex cases may take up to 10 business days

3. Refund Approval Authority:
   - Amounts up to ₹5,000: Customer service manager
   - Amounts ₹5,001 - ₹25,000: Regional manager
   - Amounts above ₹25,000: Head of operations
   - All refunds require finance team approval

4. Refund Processing:
   - Refund method: Original payment method preferred
   - Bank transfer: NEFT/RTGS within 24 hours of approval
   - Cheque refunds: Dispatch within 48 hours
   - Customer notification: SMS and email upon processing

5. Refund Tracking:
   - Unique refund reference number provided
   - Customer can track status through app/web portal
   - Regular updates sent via SMS/email
   - Dispute resolution process for delayed refunds

6. Documentation Requirements:
   - Refund request form (signed by customer)
   - Copy of original payment receipt
   - Bank account details for transfer
   - Identity proof for verification
   - Supporting documents for refund reason`,
      category: "refund",
    },
    {
      id: "sop_otp_004",
      title: "OTP Generation and Validation Procedures",
      content: `OTP Management SOP for TVS Credit

1. OTP Generation:
   - 6-digit numeric OTP for customer verification
   - Validity period: 5 minutes from generation
   - Maximum 3 attempts per OTP
   - Rate limiting: 5 OTPs per hour per customer

2. OTP Delivery Methods:
   - Primary: SMS to registered mobile number
   - Secondary: Email to registered email address
   - Backup: IVR call for critical operations
   - All delivery methods logged for audit

3. OTP Validation Process:
   - Case-insensitive validation
   - Automatic expiry after 5 minutes
   - Failed attempts counter with lockout mechanism
   - Success/failure logging for security audit

4. OTP Security Measures:
   - OTPs are never stored in plain text
   - One-time use only (invalidated after successful use)
   - Rate limiting to prevent abuse
   - Suspicious activity monitoring and alerting

5. Customer Support for OTP Issues:
   - Resend OTP: Available after 30 seconds
   - Maximum 3 resend attempts per session
   - Alternative delivery methods if SMS fails
   - Manual verification for persistent issues

6. Integration Requirements:
   - SMS gateway: Primary provider with backup
   - Email service: SMTP with authentication
   - Database: Encrypted storage of OTP hashes
   - Monitoring: Real-time delivery status tracking`,
      category: "otp",
    },
    {
      id: "sop_balance_005",
      title: "Account Balance and Statement Procedures",
      content: `Account Balance Management SOP for TVS Credit

1. Balance Inquiry Process:
   - Real-time balance calculation from core banking system
   - Available balance: Total balance minus pending transactions
   - Outstanding principal: Remaining loan amount
   - Interest accrued: Current month interest calculation

2. Statement Generation:
   - Monthly statements: Generated on 1st of each month
   - Transaction history: Available for last 12 months
   - Download formats: PDF, Excel, CSV
   - Email delivery: Automatic to registered email

3. Transaction Verification:
   - Cross-reference with core banking system
   - Verify transaction amounts and dates
   - Check for duplicate transactions
   - Flag suspicious or unusual transactions

4. Reconciliation Process:
   - Daily reconciliation with core banking system
   - Weekly reconciliation with payment gateways
   - Monthly reconciliation with accounting system
   - Quarterly audit by internal audit team

5. Customer Communication:
   - Balance updates: Real-time via app/web portal
   - Statement notifications: Email and SMS alerts
   - Transaction confirmations: Immediate notifications
   - Discrepancy reporting: Dedicated helpline number

6. Data Security:
   - All balance data encrypted in transit and at rest
   - Access controls based on user roles
   - Audit trail for all balance inquiries
   - Regular security assessments and penetration testing`,
      category: "balance",
    },
  ];

  const result = await ragClient.seedDocuments(sops);
  console.log(`✅ Seeded ${result.count} SOPs to knowledge base`);
}

/**
 * Seed demo tickets
 */
async function seedDemoTickets() {
  console.log("🎫 Seeding demo tickets...");

  const demoTickets = [
    {
      request_id: "req-demo-001",
      customer_id: "CUST-12345",
      channel: "web",
      language: "en",
      original_message:
        "My EMI payment failed for TXN123456 ₹1500. Can you help me retry?",
      masked_message:
        "My EMI payment failed for [TXN_1] [AMOUNT_1]. Can you help me retry?",
      intent: "PAYMENT_ISSUE",
      confidence: 0.85,
      action: "auto_resolve",
      status: "resolved",
      priority: "medium",
      category: "payment",
      created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      updated_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      resolved_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    },
    {
      request_id: "req-demo-002",
      customer_id: "CUST-67890",
      channel: "whatsapp",
      language: "hi",
      original_message:
        "मेरा EMI भुगतान TXN789012 ₹2000 असफल रहा। कृपया मदद करें।",
      masked_message:
        "मेरा EMI भुगतान [TXN_1] [AMOUNT_1] असफल रहा। कृपया मदद करें।",
      intent: "PAYMENT_ISSUE",
      confidence: 0.78,
      action: "needs_human",
      status: "open",
      priority: "high",
      category: "payment",
      created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
      updated_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      resolved_at: null,
    },
    {
      request_id: "req-demo-003",
      customer_id: "CUST-11111",
      channel: "sms",
      language: "en",
      original_message:
        "I need to check my account balance for loan account 1234567890",
      masked_message:
        "I need to check my account balance for loan account [ACCOUNT_1]",
      intent: "BALANCE_INQUIRY",
      confidence: 0.92,
      action: "auto_resolve",
      status: "resolved",
      priority: "low",
      category: "balance",
      created_at: new Date(Date.now() - 3 * 60 * 60 * 1000), // 3 hours ago
      updated_at: new Date(Date.now() - 3 * 60 * 60 * 1000),
      resolved_at: new Date(Date.now() - 3 * 60 * 60 * 1000),
    },
  ];

  for (const ticketData of demoTickets) {
    const ticket = await mongoClient.createTicket(ticketData);
    console.log(`✅ Created demo ticket: ${ticket.ticket_id}`);
  }
}

/**
 * Seed process events for demo tickets
 */
async function seedProcessEvents() {
  console.log("📝 Seeding process events...");

  const processEvents = [
    // Events for req-demo-001
    {
      request_id: "req-demo-001",
      step: "pii_masked",
      status: "success",
      detail: { original_length: 65, masked_length: 65, tokens_found: 2 },
      timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    },
    {
      request_id: "req-demo-001",
      step: "rag_retrieval",
      status: "success",
      detail: { documents_retrieved: 3, top_score: 0.85 },
      timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 1000),
    },
    {
      request_id: "req-demo-001",
      step: "ai_classification",
      status: "success",
      detail: {
        intent: "PAYMENT_ISSUE",
        confidence: 0.85,
        recommended_action: "auto_resolve",
      },
      timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 2000),
    },
    {
      request_id: "req-demo-001",
      step: "tool_execution",
      status: "success",
      detail: { tools_executed: 1, successful_tools: 1 },
      timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 3000),
    },
    {
      request_id: "req-demo-001",
      step: "processing_complete",
      status: "success",
      detail: { total_duration_ms: 2500, final_action: "auto_resolve" },
      timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 4000),
    },

    // Events for req-demo-002
    {
      request_id: "req-demo-002",
      step: "pii_masked",
      status: "success",
      detail: { original_length: 58, masked_length: 58, tokens_found: 2 },
      timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
    },
    {
      request_id: "req-demo-002",
      step: "translation",
      status: "success",
      detail: { source_lang: "hi", translated_length: 65 },
      timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 1000),
    },
    {
      request_id: "req-demo-002",
      step: "rag_retrieval",
      status: "success",
      detail: { documents_retrieved: 3, top_score: 0.78 },
      timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 2000),
    },
    {
      request_id: "req-demo-002",
      step: "ai_classification",
      status: "success",
      detail: {
        intent: "PAYMENT_ISSUE",
        confidence: 0.78,
        recommended_action: "needs_human",
      },
      timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 3000),
    },
    {
      request_id: "req-demo-002",
      step: "ticket_creation",
      status: "success",
      detail: { ticket_id: "TCK-DEMO-002", status: "open" },
      timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 4000),
    },
  ];

  for (const event of processEvents) {
    await mongoClient.appendProcessEvent(event.request_id, {
      step: event.step,
      status: event.status,
      detail: event.detail,
      timestamp: event.timestamp,
    });
  }

  console.log(`✅ Seeded ${processEvents.length} process events`);
}

// Run the seeding script
if (import.meta.url === `file://${process.argv[1]}`) {
  seedDemoData();
}

export { seedDemoData };
