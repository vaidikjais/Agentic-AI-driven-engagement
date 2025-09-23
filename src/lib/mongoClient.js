/**
 * MongoDB Client for TVS Credit Agentic Ticketing
 *
 * Handles ticket storage, process events, and data persistence.
 */

import { MongoClient } from "mongodb";
import env from "../env.mjs";

class MongoClientWrapper {
  constructor() {
    this.client = null;
    this.db = null;
    this.connected = false;
    this.mongoUri = env.MONGO_URI || "mongodb://localhost:27017/tvs_agentic";
  }

  async connect() {
    if (this.connected) return;

    try {
      this.client = new MongoClient(this.mongoUri);
      await this.client.connect();
      this.db = this.client.db();

      // Create indexes
      await this.createIndexes();

      this.connected = true;
      console.log("✅ MongoDB connected");
    } catch (error) {
      console.error("❌ MongoDB connection failed:", error.message);
      this.connected = false;
    }
  }

  async createIndexes() {
    if (!this.db) return;

    try {
      // Tickets collection indexes
      await this.db.collection("tickets").createIndex({ customer_id: 1 });
      await this.db
        .collection("tickets")
        .createIndex({ request_id: 1 }, { unique: true });
      await this.db.collection("tickets").createIndex({ created_at: -1 });
      await this.db.collection("tickets").createIndex({ status: 1 });

      // Process events collection indexes
      await this.db.collection("process_events").createIndex({ request_id: 1 });
      await this.db.collection("process_events").createIndex({ timestamp: -1 });
      await this.db.collection("process_events").createIndex({ step: 1 });

      // Tool logs collection indexes
      await this.db.collection("tool_logs").createIndex({ request_id: 1 });
      await this.db.collection("tool_logs").createIndex({ tool_name: 1 });
      await this.db.collection("tool_logs").createIndex({ timestamp: -1 });

      console.log("✅ MongoDB indexes created");
    } catch (error) {
      console.error("Error creating indexes:", error);
    }
  }

  /**
   * Create a new ticket
   * @param {Object} ticketData - Ticket information
   * @returns {Promise<Object>} - Created ticket
   */
  async createTicket(ticketData) {
    if (!this.connected) {
      await this.connect();
    }

    const ticket = {
      ticket_id: this.generateTicketId(),
      request_id: ticketData.request_id,
      customer_id: ticketData.customer_id,
      channel: ticketData.channel,
      language: ticketData.language,
      original_message: ticketData.original_message,
      masked_message: ticketData.masked_message,
      intent: ticketData.intent,
      confidence: ticketData.confidence,
      action: ticketData.action,
      status: ticketData.status || "open",
      created_at: new Date(),
      updated_at: new Date(),
      resolved_at: null,
      assigned_to: null,
      priority: ticketData.priority || "medium",
      category: ticketData.category || "general",
    };

    try {
      const result = await this.db.collection("tickets").insertOne(ticket);
      console.log(`✅ Created ticket: ${ticket.ticket_id}`);
      return { ...ticket, _id: result.insertedId };
    } catch (error) {
      console.error("Error creating ticket:", error);
      throw error;
    }
  }

  /**
   * Append a process event
   * @param {string} requestId - Request ID
   * @param {Object} event - Event data
   * @returns {Promise<Object>} - Created event
   */
  async appendProcessEvent(requestId, event) {
    if (!this.connected) {
      await this.connect();
    }

    const processEvent = {
      request_id: requestId,
      step: event.step,
      status: event.status,
      detail: event.detail || {},
      timestamp: new Date(),
      duration_ms: event.duration_ms || null,
      error: event.error || null,
    };

    try {
      const result = await this.db
        .collection("process_events")
        .insertOne(processEvent);
      console.log(`📝 Process event: ${event.step} - ${event.status}`);
      return { ...processEvent, _id: result.insertedId };
    } catch (error) {
      console.error("Error appending process event:", error);
      throw error;
    }
  }

  /**
   * Get process events for a request
   * @param {string} requestId - Request ID
   * @returns {Promise<Array>} - Process events
   */
  async getProcessEvents(requestId) {
    if (!this.connected) {
      await this.connect();
    }

    try {
      const events = await this.db
        .collection("process_events")
        .find({ request_id: requestId })
        .sort({ timestamp: 1 })
        .toArray();

      return events;
    } catch (error) {
      console.error("Error getting process events:", error);
      return [];
    }
  }

  /**
   * List tickets with optional filters
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Query options
   * @returns {Promise<Array>} - Tickets
   */
  async listTickets(filters = {}, options = {}) {
    if (!this.connected) {
      await this.connect();
    }

    try {
      const { limit = 50, skip = 0, sort = { created_at: -1 } } = options;

      const tickets = await this.db
        .collection("tickets")
        .find(filters)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .toArray();

      return tickets;
    } catch (error) {
      console.error("Error listing tickets:", error);
      return [];
    }
  }

  /**
   * Update ticket status
   * @param {string} ticketId - Ticket ID
   * @param {Object} updates - Updates to apply
   * @returns {Promise<Object>} - Updated ticket
   */
  async updateTicket(ticketId, updates) {
    if (!this.connected) {
      await this.connect();
    }

    try {
      const result = await this.db.collection("tickets").updateOne(
        { ticket_id: ticketId },
        {
          $set: {
            ...updates,
            updated_at: new Date(),
          },
        }
      );

      if (result.matchedCount === 0) {
        throw new Error(`Ticket ${ticketId} not found`);
      }

      console.log(`✅ Updated ticket: ${ticketId}`);
      return result;
    } catch (error) {
      console.error("Error updating ticket:", error);
      throw error;
    }
  }

  /**
   * Log tool execution
   * @param {string} requestId - Request ID
   * @param {Object} toolLog - Tool execution log
   * @returns {Promise<Object>} - Created log
   */
  async logToolExecution(requestId, toolLog) {
    if (!this.connected) {
      await this.connect();
    }

    const log = {
      request_id: requestId,
      tool_name: toolLog.tool_name,
      action: toolLog.action,
      input: toolLog.input,
      output: toolLog.output,
      status: toolLog.status,
      error: toolLog.error || null,
      duration_ms: toolLog.duration_ms || null,
      timestamp: new Date(),
    };

    try {
      const result = await this.db.collection("tool_logs").insertOne(log);
      console.log(`🔧 Tool log: ${toolLog.tool_name} - ${toolLog.status}`);
      return { ...log, _id: result.insertedId };
    } catch (error) {
      console.error("Error logging tool execution:", error);
      throw error;
    }
  }

  /**
   * Get ticket by ID
   * @param {string} ticketId - Ticket ID
   * @returns {Promise<Object|null>} - Ticket or null
   */
  async getTicket(ticketId) {
    if (!this.connected) {
      await this.connect();
    }

    try {
      const ticket = await this.db
        .collection("tickets")
        .findOne({ ticket_id: ticketId });
      return ticket;
    } catch (error) {
      console.error("Error getting ticket:", error);
      return null;
    }
  }

  /**
   * Generate unique ticket ID
   * @returns {string} - Ticket ID
   */
  generateTicketId() {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    return `TCK-${timestamp}-${random}`.toUpperCase();
  }

  /**
   * Generate unique request ID
   * @returns {string} - Request ID
   */
  generateRequestId() {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    return `req-${timestamp}-${random}`;
  }

  /**
   * Get database instance
   */
  async getDb() {
    if (!this.connected) {
      await this.connect();
    }
    return this.db;
  }

  /**
   * Close database connection
   */
  async close() {
    if (this.client) {
      await this.client.close();
      this.connected = false;
      console.log("✅ MongoDB connection closed");
    }
  }
}

// Singleton instance
const mongoClient = new MongoClientWrapper();

// Export getDb function for API routes
export const getDb = () => mongoClient.getDb();

export default mongoClient;
