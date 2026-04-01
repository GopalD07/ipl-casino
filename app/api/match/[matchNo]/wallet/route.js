import { NextResponse } from "next/server";
import { getBets, getConfig, upsertConfig, computeMatchStats } from "@/lib/analytics";

export async function PUT(request, { params }) {
  try {
    const body = await request.json();

    await upsertConfig(params.matchNo, {
      home_wallet: Number(body.home_wallet || 0),
      away_wallet: Number(body.away_wallet || 0),
      result: "pending"
    });

    const [config, homeBets, awayBets] = await Promise.all([
      getConfig(params.matchNo),
      getBets(params.matchNo, "home"),
      getBets(params.matchNo, "away")
    ]);

    return NextResponse.json({
      stats: computeMatchStats(config, homeBets, awayBets)
    });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Failed to save wallets." }, { status: 500 });
  }
}
