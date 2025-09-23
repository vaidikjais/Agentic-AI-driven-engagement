/**
 * Mock OTP Tool for TVS Credit Demo
 *
 * Provides deterministic OTP operations for demo scenarios.
 */

import mongoClient from "../mongoClient.js";

/**
 * Resend OTP to customer
 * @param {string} phone - Phone number
 * @returns {Object} - OTP resend result
 */
export async function resendOTP(phone) {
  try {
    // Generate mock OTP
    const otp = generateMockOTP();

    // Log OTP generation (in real system, this would be sent via SMS)
    console.log(`📱 Mock OTP sent to ${phone}: ${otp}`);

    // Store OTP in database for verification
    const db = mongoClient.db;
    const collection = db.collection("otp_logs");

    await collection.insertOne({
      phone: phone,
      otp: otp,
      generated_at: new Date(),
      expires_at: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
      status: "SENT",
      attempts: 0,
    });

    return {
      result: "SUCCESS",
      phone: phone,
      otp: otp, // In real system, this wouldn't be returned
      message: "OTP sent successfully",
      expires_in: 300, // 5 minutes in seconds
    };
  } catch (error) {
    console.error("Error resending OTP:", error);
    return {
      result: "FAILED",
      phone: phone,
      error: error.message,
    };
  }
}

/**
 * Generate mock OTP
 * @returns {string} - 6-digit OTP
 */
function generateMockOTP() {
  // Generate deterministic OTP based on current time
  const now = Date.now();
  const otp = (now % 1000000).toString().padStart(6, "0");
  return otp;
}

/**
 * Validate OTP
 * @param {string} phone - Phone number
 * @param {string} otp - OTP to validate
 * @returns {Object} - Validation result
 */
export async function validateOTP(phone, otp) {
  try {
    const db = mongoClient.db;
    const collection = db.collection("otp_logs");

    // Find the most recent OTP for this phone
    const otpRecord = await collection.findOne(
      {
        phone: phone,
        status: "SENT",
        expires_at: { $gt: new Date() },
      },
      { sort: { generated_at: -1 } }
    );

    if (!otpRecord) {
      return {
        result: "FAILED",
        phone: phone,
        error: "No valid OTP found",
      };
    }

    // Check if OTP matches
    if (otpRecord.otp !== otp) {
      // Increment attempts
      await collection.updateOne(
        { _id: otpRecord._id },
        { $inc: { attempts: 1 } }
      );

      return {
        result: "FAILED",
        phone: phone,
        error: "Invalid OTP",
        attempts: otpRecord.attempts + 1,
      };
    }

    // Mark OTP as used
    await collection.updateOne(
      { _id: otpRecord._id },
      { $set: { status: "USED", used_at: new Date() } }
    );

    return {
      result: "SUCCESS",
      phone: phone,
      message: "OTP validated successfully",
    };
  } catch (error) {
    console.error("Error validating OTP:", error);
    return {
      result: "FAILED",
      phone: phone,
      error: error.message,
    };
  }
}

/**
 * Check OTP status
 * @param {string} phone - Phone number
 * @returns {Object} - OTP status
 */
export async function checkOTPStatus(phone) {
  try {
    const db = mongoClient.db;
    const collection = db.collection("otp_logs");

    // Find the most recent OTP for this phone
    const otpRecord = await collection.findOne(
      { phone: phone },
      { sort: { generated_at: -1 } }
    );

    if (!otpRecord) {
      return {
        result: "NO_OTP",
        phone: phone,
        message: "No OTP found for this phone number",
      };
    }

    const now = new Date();
    const isExpired = now > otpRecord.expires_at;
    const isUsed = otpRecord.status === "USED";

    return {
      result: "SUCCESS",
      phone: phone,
      status: isUsed ? "USED" : isExpired ? "EXPIRED" : "ACTIVE",
      generated_at: otpRecord.generated_at,
      expires_at: otpRecord.expires_at,
      attempts: otpRecord.attempts,
      is_expired: isExpired,
      is_used: isUsed,
    };
  } catch (error) {
    console.error("Error checking OTP status:", error);
    return {
      result: "FAILED",
      phone: phone,
      error: error.message,
    };
  }
}

/**
 * Generate OTP for new transaction
 * @param {string} phone - Phone number
 * @param {string} txn - Transaction ID
 * @returns {Object} - OTP generation result
 */
export async function generateOTP(phone, txn) {
  try {
    const otp = generateMockOTP();

    // Log OTP generation
    console.log(`📱 Mock OTP generated for ${phone} (TXN: ${txn}): ${otp}`);

    // Store OTP in database
    const db = mongoClient.db;
    const collection = db.collection("otp_logs");

    await collection.insertOne({
      phone: phone,
      txn: txn,
      otp: otp,
      generated_at: new Date(),
      expires_at: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
      status: "SENT",
      attempts: 0,
    });

    return {
      result: "SUCCESS",
      phone: phone,
      txn: txn,
      otp: otp, // In real system, this wouldn't be returned
      message: "OTP generated successfully",
      expires_in: 300, // 5 minutes in seconds
    };
  } catch (error) {
    console.error("Error generating OTP:", error);
    return {
      result: "FAILED",
      phone: phone,
      txn: txn,
      error: error.message,
    };
  }
}

export default {
  resendOTP,
  validateOTP,
  checkOTPStatus,
  generateOTP,
};
