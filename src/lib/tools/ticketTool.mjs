/**
 * Ticket Tool for TVS Credit Demo
 *
 * Provides ticket creation and management operations.
 */

import mongoClient from "../mongoClient.js";

/**
 * Create a new ticket
 * @param {Object} params - Ticket parameters
 * @returns {Object} - Created ticket
 */
export async function createTicket(params) {
  try {
    const {
      requestId,
      userId,
      intent,
      maskedText,
      evidence = [],
      priority = "medium",
      status = "open",
      action = "needs_human",
      requiresApproval = false,
    } = params;

    // Generate ticket ID
    const ticketId = generateTicketId();

    // Create ticket document
    const ticket = {
      ticket_id: ticketId,
      request_id: requestId,
      customer_id: userId,
      intent: intent,
      masked_message: maskedText,
      evidence: evidence,
      priority: priority,
      status: status,
      action: action,
      requires_approval: requiresApproval,
      created_at: new Date(),
      updated_at: new Date(),
      resolved_at: null,
      assigned_to: null,
      resolution_notes: null,
    };

    // Insert ticket into database
    const db = mongoClient.db;
    const collection = db.collection("tickets");

    const result = await collection.insertOne(ticket);

    console.log(`🎫 Created ticket: ${ticketId} for request: ${requestId}`);

    return {
      result: "SUCCESS",
      ticket_id: ticketId,
      ticket: ticket,
      message: "Ticket created successfully",
    };
  } catch (error) {
    console.error("Error creating ticket:", error);
    return {
      result: "FAILED",
      error: error.message,
    };
  }
}

/**
 * Update ticket status
 * @param {string} ticketId - Ticket ID
 * @param {Object} updates - Updates to apply
 * @returns {Object} - Update result
 */
export async function updateTicket(ticketId, updates) {
  try {
    const db = mongoClient.db;
    const collection = db.collection("tickets");

    const updateData = {
      ...updates,
      updated_at: new Date(),
    };

    // If status is being changed to resolved, set resolved_at
    if (updates.status === "resolved") {
      updateData.resolved_at = new Date();
    }

    const result = await collection.updateOne(
      { ticket_id: ticketId },
      { $set: updateData }
    );

    if (result.matchedCount === 0) {
      return {
        result: "FAILED",
        ticket_id: ticketId,
        error: "Ticket not found",
      };
    }

    // Get updated ticket
    const updatedTicket = await collection.findOne({ ticket_id: ticketId });

    return {
      result: "SUCCESS",
      ticket_id: ticketId,
      ticket: updatedTicket,
      message: "Ticket updated successfully",
    };
  } catch (error) {
    console.error("Error updating ticket:", error);
    return {
      result: "FAILED",
      ticket_id: ticketId,
      error: error.message,
    };
  }
}

/**
 * Get ticket by ID
 * @param {string} ticketId - Ticket ID
 * @returns {Object} - Ticket data
 */
export async function getTicket(ticketId) {
  try {
    const db = mongoClient.db;
    const collection = db.collection("tickets");

    const ticket = await collection.findOne({ ticket_id: ticketId });

    if (!ticket) {
      return {
        result: "NOT_FOUND",
        ticket_id: ticketId,
        error: "Ticket not found",
      };
    }

    return {
      result: "SUCCESS",
      ticket_id: ticketId,
      ticket: ticket,
    };
  } catch (error) {
    console.error("Error getting ticket:", error);
    return {
      result: "FAILED",
      ticket_id: ticketId,
      error: error.message,
    };
  }
}

/**
 * List tickets with filters
 * @param {Object} filters - Filter criteria
 * @returns {Object} - List of tickets
 */
export async function listTickets(filters = {}) {
  try {
    const db = mongoClient.db;
    const collection = db.collection("tickets");

    const tickets = await collection
      .find(filters)
      .sort({ created_at: -1 })
      .toArray();

    return {
      result: "SUCCESS",
      tickets: tickets,
      count: tickets.length,
    };
  } catch (error) {
    console.error("Error listing tickets:", error);
    return {
      result: "FAILED",
      error: error.message,
    };
  }
}

/**
 * Resolve ticket
 * @param {string} ticketId - Ticket ID
 * @param {string} resolutionNotes - Resolution notes
 * @param {string} resolvedBy - Who resolved the ticket
 * @returns {Object} - Resolution result
 */
export async function resolveTicket(
  ticketId,
  resolutionNotes,
  resolvedBy = "system"
) {
  try {
    const updates = {
      status: "resolved",
      resolution_notes: resolutionNotes,
      resolved_by: resolvedBy,
      resolved_at: new Date(),
    };

    return await updateTicket(ticketId, updates);
  } catch (error) {
    console.error("Error resolving ticket:", error);
    return {
      result: "FAILED",
      ticket_id: ticketId,
      error: error.message,
    };
  }
}

/**
 * Assign ticket to agent
 * @param {string} ticketId - Ticket ID
 * @param {string} agentId - Agent ID
 * @returns {Object} - Assignment result
 */
export async function assignTicket(ticketId, agentId) {
  try {
    const updates = {
      assigned_to: agentId,
      status: "assigned",
    };

    return await updateTicket(ticketId, updates);
  } catch (error) {
    console.error("Error assigning ticket:", error);
    return {
      result: "FAILED",
      ticket_id: ticketId,
      error: error.message,
    };
  }
}

/**
 * Generate unique ticket ID
 * @returns {string} - Ticket ID
 */
function generateTicketId() {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 4);
  return `TCK-${timestamp}-${random}`.toUpperCase();
}

export default {
  createTicket,
  updateTicket,
  getTicket,
  listTickets,
  resolveTicket,
  assignTicket,
};
