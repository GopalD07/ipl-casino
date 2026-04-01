import { NextResponse } from "next/server";
import { IPL_SCHEDULE } from "@/lib/schedule";

export async function GET() {
  const today = new Date().toISOString().slice(0, 10);
  return NextResponse.json(
    IPL_SCHEDULE.map((match) => ({
      ...match,
      is_today: match.date === today,
      is_past: match.date < today
    }))
  );
}
