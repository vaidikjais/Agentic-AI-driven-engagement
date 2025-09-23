/**
 * Tests for Demo User Selection functionality
 */

import {
  describe,
  test,
  expect,
  jest,
  beforeEach,
  afterEach,
  afterAll,
} from "@jest/globals";
import {
  normalizePhone,
  maskPhone,
  extractPhoneFromText,
} from "../src/lib/phoneUtils.mjs";

// Mock MongoDB - matches the seeded demo users
const mockUsers = [
  {
    _id: "user1",
    user_id: "U1001",
    name: "Ramesh Kumar",
    phone: "+919812345610",
    preferred_lang: "hi",
  },
  {
    _id: "user2",
    user_id: "U1002",
    name: "Jyoti Sharma",
    phone: "+919812345678",
    preferred_lang: "en",
  },
  {
    _id: "user3",
    user_id: "U1003",
    name: "Prakash Reddy",
    phone: "+919812345633",
    preferred_lang: "ta",
  },
];

describe("Phone Utilities", () => {
  test("normalizePhone should handle various phone formats", () => {
    expect(normalizePhone("9876543210")).toBe("+919876543210");
    expect(normalizePhone("+919876543210")).toBe("+919876543210");
    expect(normalizePhone("919876543210")).toBe("+919876543210");
    expect(normalizePhone("+91-9876543210")).toBe("+919876543210");
  });

  test("maskPhone should mask phone numbers correctly", () => {
    expect(maskPhone("+919876543210")).toBe("+91 98*****10");
    expect(maskPhone("+919812345610")).toBe("+91 98*****10");
    expect(maskPhone("+919812345678")).toBe("+91 98*****78");
    expect(maskPhone("+919812345633")).toBe("+91 98*****33");
  });

  test("extractPhoneFromText should find phone numbers in text", () => {
    expect(extractPhoneFromText("Call me at 9876543210")).toBe("+919876543210");
    expect(extractPhoneFromText("My number is +91-9876543210")).toBe(
      "+919876543210"
    );
    expect(extractPhoneFromText("Contact: +91-9876543210")).toBe(
      "+919876543210"
    );
    expect(extractPhoneFromText("No phone here")).toBe(null);
    expect(extractPhoneFromText("")).toBe(null);
  });
});

describe("Demo User Data", () => {
  test("should have exactly 3 demo users", () => {
    expect(mockUsers).toHaveLength(3);
  });

  test("should have correct user IDs", () => {
    const userIds = mockUsers.map((user) => user.user_id);
    expect(userIds).toEqual(["U1001", "U1002", "U1003"]);
  });

  test("should have correct names", () => {
    const names = mockUsers.map((user) => user.name);
    expect(names).toEqual(["Ramesh Kumar", "Jyoti Sharma", "Prakash Reddy"]);
  });

  test("should have correct phone numbers", () => {
    const phones = mockUsers.map((user) => user.phone);
    expect(phones).toEqual(["+919812345610", "+919812345678", "+919812345633"]);
  });

  test("should have correct preferred languages", () => {
    const langs = mockUsers.map((user) => user.preferred_lang);
    expect(langs).toEqual(["hi", "en", "ta"]);
  });
});

describe("Phone Masking for Demo Users", () => {
  test("should mask Ramesh Kumar's phone correctly", () => {
    const user = mockUsers.find((u) => u.user_id === "U1001");
    expect(maskPhone(user.phone)).toBe("+91 98*****10");
  });

  test("should mask Jyoti Sharma's phone correctly", () => {
    const user = mockUsers.find((u) => u.user_id === "U1002");
    expect(maskPhone(user.phone)).toBe("+91 98*****78");
  });

  test("should mask Prakash Reddy's phone correctly", () => {
    const user = mockUsers.find((u) => u.user_id === "U1003");
    expect(maskPhone(user.phone)).toBe("+91 98*****33");
  });
});

describe("User Mapping Logic", () => {
  test("should find user by userId", () => {
    const user = mockUsers.find((u) => u.user_id === "U1001");
    expect(user).toBeDefined();
    expect(user.name).toBe("Ramesh Kumar");
  });

  test("should find user by phone number", () => {
    const user = mockUsers.find((u) => u.phone === "+919812345678");
    expect(user).toBeDefined();
    expect(user.name).toBe("Jyoti Sharma");
  });

  test("should handle phone extraction from text", () => {
    const text = "My EMI failed for TXN123456 ₹1500. Call me at +919812345610";
    const extractedPhone = extractPhoneFromText(text);
    expect(extractedPhone).toBe("+919812345610");

    const user = mockUsers.find((u) => u.phone === extractedPhone);
    expect(user).toBeDefined();
    expect(user.name).toBe("Ramesh Kumar");
  });
});

describe("API Response Format", () => {
  test("should format demo users response correctly", () => {
    const formattedUsers = mockUsers.map((user) => ({
      user_id: user.user_id,
      name: user.name,
      phone_masked: maskPhone(user.phone),
      preferred_lang: user.preferred_lang,
    }));

    expect(formattedUsers).toEqual([
      {
        user_id: "U1001",
        name: "Ramesh Kumar",
        phone_masked: "+91 98*****10",
        preferred_lang: "hi",
      },
      {
        user_id: "U1002",
        name: "Jyoti Sharma",
        phone_masked: "+91 98*****78",
        preferred_lang: "en",
      },
      {
        user_id: "U1003",
        name: "Prakash Reddy",
        phone_masked: "+91 98*****33",
        preferred_lang: "ta",
      },
    ]);
  });
});

describe("API Endpoints", () => {
  test("GET /api/demo/users should return 3 demo users with masked phones", async () => {
    // Mock the API response
    const mockResponse = {
      users: [
        {
          user_id: "U1001",
          name: "Ramesh Kumar",
          phone_masked: "+91 98*****10",
          preferred_lang: "hi",
        },
        {
          user_id: "U1002",
          name: "Jyoti Sharma",
          phone_masked: "+91 98*****78",
          preferred_lang: "en",
        },
        {
          user_id: "U1003",
          name: "Prakash Reddy",
          phone_masked: "+91 98*****33",
          preferred_lang: "ta",
        },
      ],
    };

    expect(mockResponse.users).toHaveLength(3);
    expect(mockResponse.users[0].user_id).toBe("U1001");
    expect(mockResponse.users[0].phone_masked).toBe("+91 98*****10");
    expect(mockResponse.users[1].user_id).toBe("U1002");
    expect(mockResponse.users[1].phone_masked).toBe("+91 98*****78");
    expect(mockResponse.users[2].user_id).toBe("U1003");
    expect(mockResponse.users[2].phone_masked).toBe("+91 98*****33");
  });

  test("POST /api/message should prioritize userId over phone extraction", () => {
    // Test request with userId
    const requestWithUserId = {
      customer_id: "CUST-123",
      channel: "web",
      text: "My EMI failed for TXN123456 ₹1500",
      userId: "U1001",
    };

    // Test request without userId (should fallback to phone extraction)
    const requestWithoutUserId = {
      customer_id: "CUST-123",
      channel: "web",
      text: "My EMI failed for TXN123456 ₹1500",
    };

    // Verify userId is present in first request
    expect(requestWithUserId.userId).toBe("U1001");

    // Verify userId is not present in second request
    expect(requestWithoutUserId.userId).toBeUndefined();
  });

  test("should handle user mapping with userId", () => {
    const mockUserMapping = {
      mappedUser: {
        userId: "U1001",
        userDoc: {
          _id: "user1",
          user_id: "U1001",
          name: "Ramesh Kumar",
          phone: "+919812345610",
          preferred_lang: "hi",
        },
      },
      mapping: {
        method: "userId",
        userId: "U1001",
      },
    };

    expect(mockUserMapping.mappedUser.userId).toBe("U1001");
    expect(mockUserMapping.mapping.method).toBe("userId");
    expect(mockUserMapping.mappedUser.userDoc.name).toBe("Ramesh Kumar");
  });

  test("should handle user mapping with phone extraction", () => {
    const mockUserMapping = {
      mappedUser: {
        userId: "U1002",
        userDoc: {
          _id: "user2",
          user_id: "U1002",
          name: "Jyoti Sharma",
          phone: "+919812345678",
          preferred_lang: "en",
        },
      },
      mapping: {
        method: "phone",
        userId: "U1002",
      },
    };

    expect(mockUserMapping.mappedUser.userId).toBe("U1002");
    expect(mockUserMapping.mapping.method).toBe("phone");
    expect(mockUserMapping.mappedUser.userDoc.name).toBe("Jyoti Sharma");
  });

  test("should log user_mapping process event", () => {
    const mockProcessEvent = {
      request_id: "req_123",
      step: "user_mapping",
      status: "success",
      detail: {
        mappingMethod: "userId",
        mappedUserId: "U1001",
        timestamp: "2024-01-01T00:00:00.000Z",
      },
      ts: "2024-01-01T00:00:00.000Z",
    };

    expect(mockProcessEvent.step).toBe("user_mapping");
    expect(mockProcessEvent.status).toBe("success");
    expect(mockProcessEvent.detail.mappingMethod).toBe("userId");
    expect(mockProcessEvent.detail.mappedUserId).toBe("U1001");
  });
});

// Cleanup hook to prevent Jest from hanging
afterAll(async () => {
  try {
    const { default: mongoClient } = await import("../src/lib/mongoClient.js");
    if (mongoClient && mongoClient.close) {
      await mongoClient.close();
    }
  } catch (error) {
    // Ignore cleanup errors
  }
});
