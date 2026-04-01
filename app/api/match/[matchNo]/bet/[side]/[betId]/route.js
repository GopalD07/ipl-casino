import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getBets, getConfig, computeMatchStats } from "@/lib/analytics";

export async function DELETE(_request, { params }) {
  try {
    if (!["home", "away"].includes(params.side)) {
      return NextResponse.json({ error: "bad side" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("bets")
      .delete()
      .eq("id", Number(params.betId))
      .eq("match_no", Number(params.matchNo));

    if (error) {
      throw error;
    }

    const [config, homeBets, awayBets] = await Promise.all([
      getConfig(params.matchNo),
      getBets(params.matchNo, "home"),
      getBets(params.matchNo, "away")
    ]);

    return NextResponse.json({
      stats: computeMatchStats(config, homeBets, awayBets)
    });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Failed to delete bet." }, { status: 500 });
  }
}
