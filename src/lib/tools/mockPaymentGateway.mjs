/**
 * Mock Payment Gateway Tool for TVS Credit Demo
 *
 * Provides deterministic payment gateway operations for demo scenarios.
 */

import mongoClient from "../mongoClient.js";

/**
 * Query payment gateway for transaction status
 * @param {string} txn - Transaction ID
 * @returns {Object} - Payment gateway status
 */
export async function queryPaymentGateway(txn) {
  try {
    const db = mongoClient.db;
    const collection = db.collection("transactions");

    const transaction = await collection.findOne({ txn: txn });

    if (!transaction) {
      return {
        txn: txn,
        status: "NOT_FOUND",
        error: "Transaction not found",
      };
    }

    return {
      txn: txn,
      status: transaction.gateway_status,
      ledger_posted: transaction.ledger_posted,
      amount: transaction.amount,
      user_id: transaction.user_id,
      last_checked: transaction.last_checked,
    };
  } catch (error) {
    console.error("Error querying payment gateway:", error);
    return {
      txn: txn,
      status: "ERROR",
      error: error.message,
    };
  }
}

/**
 * Trigger reconciliation process
 * @param {string} txn - Transaction ID
 * @returns {Object} - Reconciliation result
 */
export async function triggerReconciliation(txn) {
  try {
    const db = mongoClient.db;
    const collection = db.collection("transactions");

    // Update ledger_posted to true
    const result = await collection.updateOne(
      { txn: txn },
      {
        $set: {
          ledger_posted: true,
          last_checked: new Date(),
          reconciliation_date: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return {
        result: "FAILED",
        txn: txn,
        error: "Transaction not found",
      };
    }

    // Get updated transaction
    const updatedTransaction = await collection.findOne({ txn: txn });

    return {
      result: "SUCCESS",
      txn: txn,
      ledger_posted: updatedTransaction.ledger_posted,
      reconciliation_date: updatedTransaction.reconciliation_date,
      message: "Ledger posting completed successfully",
    };
  } catch (error) {
    console.error("Error triggering reconciliation:", error);
    return {
      result: "FAILED",
      txn: txn,
      error: error.message,
    };
  }
}

/**
 * Check payment status (wrapper for queryPaymentGateway)
 * @param {string} txn - Transaction ID
 * @returns {Object} - Payment status
 */
export async function checkPaymentStatus(txn) {
  return await queryPaymentGateway(txn);
}

/**
 * Process payment (mock implementation)
 * @param {Object} params - Payment parameters
 * @returns {Object} - Payment result
 */
export async function processPayment(params) {
  // Mock payment processing
  return {
    result: "SUCCESS",
    txn: params.txn || "TXN" + Date.now(),
    status: "CAPTURED",
    amount: params.amount,
    message: "Payment processed successfully",
  };
}

/**
 * Retry failed payment (mock implementation)
 * @param {string} txn - Transaction ID
 * @returns {Object} - Retry result
 */
export async function retryFailedPayment(txn) {
  try {
    const db = mongoClient.db;
    const collection = db.collection("transactions");

    // Update gateway status to CAPTURED
    const result = await collection.updateOne(
      { txn: txn },
      {
        $set: {
          gateway_status: "CAPTURED",
          last_checked: new Date(),
          retry_count: { $inc: 1 },
        },
      }
    );

    if (result.matchedCount === 0) {
      return {
        result: "FAILED",
        txn: txn,
        error: "Transaction not found",
      };
    }

    return {
      result: "SUCCESS",
      txn: txn,
      status: "CAPTURED",
      message: "Payment retry successful",
    };
  } catch (error) {
    console.error("Error retrying payment:", error);
    return {
      result: "FAILED",
      txn: txn,
      error: error.message,
    };
  }
}

export default {
  queryPaymentGateway,
  triggerReconciliation,
  checkPaymentStatus,
  processPayment,
  retryFailedPayment,
};
