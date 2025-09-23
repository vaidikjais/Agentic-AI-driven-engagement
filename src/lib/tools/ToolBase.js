/**
 * Base class for all tools in the TVS Credit Agentic system
 *
 * Provides common interface and functionality for tool execution.
 */

class ToolBase {
  constructor(name, description) {
    this.name = name;
    this.description = description;
    this.requiredPermissions = [];
    this.sensitiveActions = [];
  }

  /**
   * Execute the tool with given parameters
   * @param {Object} params - Tool parameters
   * @param {Object} context - Execution context (request_id, customer_id, etc.)
   * @returns {Promise<Object>} - Tool execution result
   */
  async execute(params, context) {
    const startTime = Date.now();

    try {
      // Validate parameters
      this.validateParams(params);

      // Check permissions
      await this.checkPermissions(params, context);

      // Execute the tool
      const result = await this.performAction(params, context);

      const duration = Date.now() - startTime;

      return {
        success: true,
        result,
        duration_ms: duration,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        success: false,
        error: error.message,
        duration_ms: duration,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Validate tool parameters
   * @param {Object} params - Parameters to validate
   * @throws {Error} - If validation fails
   */
  validateParams(params) {
    // Override in subclasses
    if (!params || typeof params !== "object") {
      throw new Error("Invalid parameters provided");
    }
  }

  /**
   * Check if tool has required permissions
   * @param {Object} params - Tool parameters
   * @param {Object} context - Execution context
   * @throws {Error} - If permissions insufficient
   */
  async checkPermissions(params, context) {
    // Override in subclasses for specific permission checks
    return true;
  }

  /**
   * Perform the actual tool action
   * @param {Object} params - Tool parameters
   * @param {Object} context - Execution context
   * @returns {Promise<Object>} - Action result
   */
  async performAction(params, context) {
    throw new Error("performAction must be implemented by subclass");
  }

  /**
   * Check if action is sensitive and requires special handling
   * @param {string} action - Action name
   * @returns {boolean} - True if sensitive
   */
  isSensitiveAction(action) {
    return this.sensitiveActions.includes(action);
  }

  /**
   * Get tool metadata
   * @returns {Object} - Tool information
   */
  getMetadata() {
    return {
      name: this.name,
      description: this.description,
      requiredPermissions: this.requiredPermissions,
      sensitiveActions: this.sensitiveActions,
    };
  }
}

export default ToolBase;
