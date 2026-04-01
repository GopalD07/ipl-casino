import { NextResponse } from "next/server";
import { getMatchPayload } from "@/lib/analytics";

export async function GET(_request, { params }) {
  try {
    const payload = await getMatchPayload(params.matchNo);
    return NextResponse.json(payload);
  } catch (error) {
    return NextResponse.json({ error: error.message || "Failed to load match." }, { status: 500 });
  }
}
