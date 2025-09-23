/**
 * OTP Tool for TVS Credit
 *
 * Handles OTP generation, validation, and resending.
 */

import ToolBase from "./ToolBase.js";

class OTPTool extends ToolBase {
  constructor() {
    super(
      "OTP",
      "Handles OTP generation, validation, and resending for customer verification"
    );

    this.requiredPermissions = ["otp_read", "otp_write"];
    this.sensitiveActions = ["generate_otp", "validate_otp"];
  }

  validateParams(params) {
    super.validateParams(params);

    const { action } = params;
    if (!action) {
      throw new Error("Action is required");
    }

    const validActions = [
      "generate_otp",
      "validate_otp",
      "resend_otp",
      "check_otp_status",
    ];

    if (!validActions.includes(action)) {
      throw new Error(`Invalid action: ${action}`);
    }
  }

  async performAction(params, context) {
    const { action, ...actionParams } = params;

    switch (action) {
      case "generate_otp":
        return await this.generateOTP(actionParams, context);

      case "validate_otp":
        return await this.validateOTP(actionParams, context);

      case "resend_otp":
        return await this.resendOTP(actionParams, context);

      case "check_otp_status":
        return await this.checkOTPStatus(actionParams, context);

      default:
        throw new Error(`Unsupported action: ${action}`);
    }
  }

  async generateOTP(params, context) {
    const { customer_id, phone_number, purpose = "verification" } = params;

    if (!customer_id || !phone_number) {
      throw new Error("Customer ID and phone number are required");
    }

    // Mock implementation
    if (process.env.MOCK_MODE === "true") {
      const otp = this.generateMockOTP();
      const expiry = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

      return {
        otp_id: `OTP_${Date.now()}`,
        customer_id,
        phone_number: this.maskPhoneNumber(phone_number),
        purpose,
        expires_at: expiry.toISOString(),
        attempts_remaining: 3,
        status: "sent",
      };
    }

    // TODO: Integrate with actual SMS/OTP service
    // Example: Twilio, AWS SNS, or internal SMS gateway
    throw new Error("OTP generation not implemented");
  }

  async validateOTP(params, context) {
    const { otp_id, otp_code, customer_id } = params;

    if (!otp_id || !otp_code || !customer_id) {
      throw new Error("OTP ID, code, and customer ID are required");
    }

    // Mock implementation
    if (process.env.MOCK_MODE === "true") {
      // In mock mode, accept any 6-digit OTP
      if (/^\d{6}$/.test(otp_code)) {
        return {
          otp_id,
          customer_id,
          status: "validated",
          validated_at: new Date().toISOString(),
        };
      } else {
        return {
          otp_id,
          customer_id,
          status: "invalid",
          error: "Invalid OTP format",
        };
      }
    }

    // TODO: Validate with actual OTP service
    throw new Error("OTP validation not implemented");
  }

  async resendOTP(params, context) {
    const { otp_id, customer_id } = params;

    if (!otp_id || !customer_id) {
      throw new Error("OTP ID and customer ID are required");
    }

    // Mock implementation
    if (process.env.MOCK_MODE === "true") {
      const newExpiry = new Date(Date.now() + 5 * 60 * 1000);

      return {
        otp_id,
        customer_id,
        status: "resent",
        expires_at: newExpiry.toISOString(),
        attempts_remaining: 3,
        resent_at: new Date().toISOString(),
      };
    }

    // TODO: Resend OTP via SMS service
    throw new Error("OTP resend not implemented");
  }

  async checkOTPStatus(params, context) {
    const { otp_id, customer_id } = params;

    if (!otp_id || !customer_id) {
      throw new Error("OTP ID and customer ID are required");
    }

    // Mock implementation
    if (process.env.MOCK_MODE === "true") {
      return {
        otp_id,
        customer_id,
        status: "active",
        expires_at: new Date(Date.now() + 3 * 60 * 1000).toISOString(),
        attempts_remaining: 2,
        created_at: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
      };
    }

    // TODO: Check OTP status from database/service
    throw new Error("OTP status check not implemented");
  }

  generateMockOTP() {
    // Generate a 6-digit OTP
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  maskPhoneNumber(phoneNumber) {
    // Mask phone number for security (show only last 4 digits)
    if (phoneNumber.length <= 4) return phoneNumber;
    return "*".repeat(phoneNumber.length - 4) + phoneNumber.slice(-4);
  }
}

export default OTPTool;
