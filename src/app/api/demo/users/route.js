import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongoClient.js";
import { maskPhone } from "@/lib/phoneUtils.mjs";

/**
 * GET /api/demo/users
 * Returns the three demo users with masked phone numbers
 */
export async function GET() {
  try {
    const db = await getDb();
    const usersCollection = db.collection("users");

    // Fetch the three demo users
    const users = await usersCollection
      .find({
        user_id: { $in: ["U1001", "U1002", "U1003"] },
      })
      .toArray();

    // Mask phone numbers and format response
    const maskedUsers = users.map((user) => ({
      user_id: user.user_id,
      name: user.name,
      phone_masked: maskPhone(user.phone),
      preferred_lang: user.preferred_lang,
    }));

    return NextResponse.json({
      users: maskedUsers,
    });
  } catch (error) {
    console.error("Error fetching demo users:", error);
    return NextResponse.json(
      { error: "Failed to fetch demo users" },
      { status: 500 }
    );
  }
}
