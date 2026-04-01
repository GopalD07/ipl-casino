import { NextResponse } from "next/server";
import { IPL_SCHEDULE } from "@/lib/schedule";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    matches: IPL_SCHEDULE.length
  });
}
