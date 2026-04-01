import { NextResponse } from "next/server";
import { getAnalyticsPayload } from "@/lib/analytics";

export async function GET() {
  try {
    const payload = await getAnalyticsPayload();
    return NextResponse.json(payload);
  } catch (error) {
    return NextResponse.json({ error: error.message || "Failed to load analytics." }, { status: 500 });
  }
}
