/**
 * Jest test setup file
 */

import dotenv from "dotenv";
import { jest } from "@jest/globals";
dotenv.config();

// Set test environment variables
process.env.NODE_ENV = "test";
process.env.MOCK_MODE = "true";
process.env.MONGO_URI = "mongodb://localhost:27017/tvs_agentic_test";
process.env.QDRANT_URL = "http://localhost:6333";

// Mock MongoDB connection to prevent authentication errors
jest.mock("../src/lib/mongoClient.js", () => {
  const mockDb = {
    collection: jest.fn(() => ({
      find: jest.fn(() => ({
        sort: jest.fn(() => ({
          limit: jest.fn(() => ({
            toArray: jest.fn(() => Promise.resolve([])),
          }))
        }))
      })),
      findOne: jest.fn(() => Promise.resolve(null)),
      insertOne: jest.fn(() => Promise.resolve({ insertedId: "mock_id" })),
      createIndex: jest.fn(() => Promise.resolve()),
    })),
  };

  return {
    getDb: jest.fn(() => Promise.resolve(mockDb)),
    default: {
      connect: jest.fn(() => Promise.resolve()),
      createIndexes: jest.fn(() => Promise.resolve()),
      createTicket: jest.fn(() =>
        Promise.resolve({ ticket_id: "TCK-TEST-001" })
      ),
      appendProcessEvent: jest.fn(() => Promise.resolve()),
      getProcessEvents: jest.fn(() => Promise.resolve([])),
      listTickets: jest.fn(() => Promise.resolve([])),
      updateTicket: jest.fn(() => Promise.resolve()),
      logToolExecution: jest.fn(() => Promise.resolve()),
      getTicket: jest.fn(() => Promise.resolve(null)),
      generateTicketId: jest.fn(() => "TCK-TEST-001"),
      generateRequestId: jest.fn(() => "req-test-001"),
      close: jest.fn(() => Promise.resolve()),
    },
  };
});

// Mock conversation client
jest.mock("../src/lib/conversationClient.mjs", () => ({
  hashText: jest.fn((text) => {
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(text || '').digest('hex');
  }),
  appendMessage: jest.fn(() => Promise.resolve({ _id: 'mock_id' })),
  fetchRecentMessages: jest.fn(() => Promise.resolve([]))
}));
