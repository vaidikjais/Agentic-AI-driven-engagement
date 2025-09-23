// MongoDB initialization script for TVS Agentic Ticketing (No Authentication)

// Create database
db = db.getSiblingDB("tvs_agentic");

// Create collections with initial structure
db.createCollection("tickets");
db.createCollection("process_events");
db.createCollection("tool_logs");
db.createCollection("users");
db.createCollection("transactions");

// Create indexes for better performance
db.tickets.createIndex({ customer_id: 1 });
db.tickets.createIndex({ request_id: 1 }, { unique: true });
db.tickets.createIndex({ created_at: -1 });
db.tickets.createIndex({ status: 1 });

db.process_events.createIndex({ request_id: 1 });
db.process_events.createIndex({ timestamp: -1 });
db.process_events.createIndex({ step: 1 });

db.tool_logs.createIndex({ request_id: 1 });
db.tool_logs.createIndex({ tool_name: 1 });
db.tool_logs.createIndex({ timestamp: -1 });

db.users.createIndex({ user_id: 1 }, { unique: true });
db.users.createIndex({ phone: 1 }, { unique: true });

db.transactions.createIndex({ txn: 1 }, { unique: true });
db.transactions.createIndex({ user_id: 1 });
db.transactions.createIndex({ gateway_status: 1 });

print("✅ TVS Agentic database initialized successfully (no authentication)");
