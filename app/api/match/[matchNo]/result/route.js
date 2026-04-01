import { NextResponse } from "next/server";
import { computeGlobalAnalytics, getBets, getConfig, upsertConfig, computeMatchStats } from "@/lib/analytics";

export async function PUT(request, { params }) {
  try {
    const body = await request.json();
    const result = body.result;

    if (!["home", "away", "void", "pending"].includes(result)) {
      return NextResponse.json({ error: "result: home/away/void/pending" }, { status: 400 });
    }

    await upsertConfig(params.matchNo, { result });

    const [config, homeBets, awayBets, analytics] = await Promise.all([
      getConfig(params.matchNo),
      getBets(params.matchNo, "home"),
      getBets(params.matchNo, "away"),
      computeGlobalAnalytics()
    ]);

    return NextResponse.json({
      stats: computeMatchStats(config, homeBets, awayBets),
      analytics
    });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Failed to settle match." }, { status: 500 });
  }
}
