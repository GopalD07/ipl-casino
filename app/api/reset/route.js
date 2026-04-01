import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST() {
  try {
    const supabase = getSupabaseAdmin();

    const [{ error: betsError }, { error: configsError }] = await Promise.all([
      supabase.from("bets").delete().neq("id", 0),
      supabase.from("match_configs").delete().neq("match_no", 0)
    ]);

    if (betsError) {
      throw betsError;
    }

    if (configsError) {
      throw configsError;
    }

    return NextResponse.json({ message: "Reset" });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Failed to reset data." }, { status: 500 });
  }
}
