import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getBets, getConfig, computeMatchStats } from "@/lib/analytics";

export async function POST(request, { params }) {
  try {
    const body = await request.json();
    const side = body.side;
    const placed = Number(body.placed || 0);
    const win = Number(body.win || 0);

    if (!["home", "away"].includes(side)) {
      return NextResponse.json({ error: "side: home or away" }, { status: 400 });
    }

    if (placed <= 0) {
      return NextResponse.json({ error: "placed > 0" }, { status: 400 });
    }

    if (win < 0) {
      return NextResponse.json({ error: "win >= 0" }, { status: 400 });
    }

    await getConfig(params.matchNo);

    const payload = {
      match_no: Number(params.matchNo),
      side,
      placed,
      win,
      odd: placed > 0 ? Number((win / placed).toFixed(4)) : 0,
      created_at: new Date().toISOString()
    };

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("bets").insert(payload).select().single();

    if (error) {
      throw error;
    }

    const [config, homeBets, awayBets] = await Promise.all([
      getConfig(params.matchNo),
      getBets(params.matchNo, "home"),
      getBets(params.matchNo, "away")
    ]);

    return NextResponse.json(
      {
        bet: data,
        stats: computeMatchStats(config, homeBets, awayBets)
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json({ error: error.message || "Failed to add bet." }, { status: 500 });
  }
}
