import { IPL_SCHEDULE } from "@/lib/schedule";
import { getSupabaseAdmin } from "@/lib/supabase";

function round(value, digits = 4) {
  return Number(Number(value || 0).toFixed(digits));
}

export function computeMatchStats(config, homeBets, awayBets) {
  const summarize = (bets) => {
    const placed = bets.reduce((sum, bet) => sum + Number(bet.placed || 0), 0);
    const win = bets.reduce((sum, bet) => sum + Number(bet.win || 0), 0);
    const avgOdd = placed > 0 ? win / placed : 0;

    return {
      count: bets.length,
      placed: round(placed),
      win: round(win),
      avg_odd: round(avgOdd),
      profit: round(win - placed)
    };
  };

  const home = summarize(homeBets);
  const away = summarize(awayBets);
  const totalPlaced = home.placed + away.placed;
  const homeWallet = Number(config?.home_wallet || 0);
  const awayWallet = Number(config?.away_wallet || 0);
  const result = config?.result || "pending";

  let netPnl = 0;
  if (result === "home") {
    netPnl = round(home.win - totalPlaced);
  } else if (result === "away") {
    netPnl = round(away.win - totalPlaced);
  }

  return {
    home,
    away,
    total_placed: round(totalPlaced),
    home_wallet: round(homeWallet),
    away_wallet: round(awayWallet),
    home_wallet_left: round(homeWallet - home.placed),
    away_wallet_left: round(awayWallet - away.placed),
    result,
    net_pnl: netPnl
  };
}

export async function getConfig(matchNo) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("match_configs")
    .select("*")
    .eq("match_no", Number(matchNo))
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (data) {
    return data;
  }

  const fallback = {
    match_no: Number(matchNo),
    home_wallet: 0,
    away_wallet: 0,
    result: "pending"
  };

  const { data: inserted, error: insertError } = await supabase
    .from("match_configs")
    .insert(fallback)
    .select()
    .single();

  if (insertError) {
    throw insertError;
  }

  return inserted;
}

export async function upsertConfig(matchNo, values) {
  const supabase = getSupabaseAdmin();
  const payload = {
    match_no: Number(matchNo),
    ...values
  };

  const { error } = await supabase
    .from("match_configs")
    .upsert(payload, { onConflict: "match_no" });

  if (error) {
    throw error;
  }
}

export async function getBets(matchNo, side) {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("bets")
    .select("*")
    .eq("match_no", Number(matchNo))
    .order("id", { ascending: true });

  if (side) {
    query = query.eq("side", side);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return data || [];
}

export async function getMatchPayload(matchNo) {
  const [config, homeBets, awayBets] = await Promise.all([
    getConfig(matchNo),
    getBets(matchNo, "home"),
    getBets(matchNo, "away")
  ]);

  return {
    match_info: IPL_SCHEDULE.find((match) => match.match === Number(matchNo)) || null,
    doc: {
      home_bets: homeBets,
      away_bets: awayBets,
      home_wallet: Number(config.home_wallet || 0),
      away_wallet: Number(config.away_wallet || 0),
      result: config.result || "pending"
    },
    stats: computeMatchStats(config, homeBets, awayBets)
  };
}

export async function computeGlobalAnalytics() {
  const supabase = getSupabaseAdmin();

  const [{ data: configs, error: configsError }, { data: bets, error: betsError }] = await Promise.all([
    supabase.from("match_configs").select("*"),
    supabase.from("bets").select("*")
  ]);

  if (configsError) {
    throw configsError;
  }

  if (betsError) {
    throw betsError;
  }

  const allConfigs = configs || [];
  const allBets = bets || [];
  const betMap = new Map();

  for (const bet of allBets) {
    const key = Number(bet.match_no);
    if (!betMap.has(key)) {
      betMap.set(key, { home: [], away: [] });
    }
    betMap.get(key)[bet.side].push(bet);
  }

  let totalPlaced = 0;
  let netPnl = 0;
  let wins = 0;
  let losses = 0;
  let pending = 0;
  let running = 0;
  const cumulative = [];
  const teamPnl = {};

  for (const config of allConfigs) {
    const matchNo = Number(config.match_no);
    const groupedBets = betMap.get(matchNo) || { home: [], away: [] };
    const stats = computeMatchStats(config, groupedBets.home, groupedBets.away);
    totalPlaced += stats.total_placed;

    if (stats.result === "pending") {
      pending += 1;
    } else {
      running += stats.net_pnl;
      netPnl += stats.net_pnl;
      if (stats.net_pnl >= 0) {
        wins += 1;
      } else {
        losses += 1;
      }
      cumulative.push({ label: `M${matchNo}`, value: round(running) });
    }

    const matchInfo = IPL_SCHEDULE.find((match) => match.match === matchNo);
    if (!matchInfo) {
      continue;
    }

    for (const [side, team] of [
      ["home", matchInfo.home],
      ["away", matchInfo.away]
    ]) {
      const sideStats = stats[side];
      if (!teamPnl[team]) {
        teamPnl[team] = { placed: 0, win: 0, bets: 0 };
      }
      teamPnl[team].placed += sideStats.placed;
      teamPnl[team].win += sideStats.win;
      teamPnl[team].bets += sideStats.count;
    }
  }

  const roi = totalPlaced > 0 ? (netPnl / totalPlaced) * 100 : 0;

  return {
    total_placed: round(totalPlaced, 2),
    net_pnl: round(netPnl, 2),
    roi: round(roi, 2),
    wins,
    losses,
    pending,
    win_rate: round((wins / Math.max(wins + losses, 1)) * 100, 1),
    cumulative_pnl: cumulative,
    team_pnl: teamPnl
  };
}

export async function getAnalyticsPayload() {
  const supabase = getSupabaseAdmin();
  const analytics = await computeGlobalAnalytics();
  const [{ data: configs, error: configsError }, { data: bets, error: betsError }] = await Promise.all([
    supabase.from("match_configs").select("*"),
    supabase.from("bets").select("*")
  ]);

  if (configsError) {
    throw configsError;
  }

  if (betsError) {
    throw betsError;
  }

  const betMap = new Map();
  for (const bet of bets || []) {
    const matchNo = Number(bet.match_no);
    if (!betMap.has(matchNo)) {
      betMap.set(matchNo, { home: [], away: [] });
    }
    betMap.get(matchNo)[bet.side].push(bet);
  }

  const matches = (configs || []).map((config) => {
    const matchNo = Number(config.match_no);
    const groupedBets = betMap.get(matchNo) || { home: [], away: [] };
    const stats = computeMatchStats(config, groupedBets.home, groupedBets.away);

    return {
      match_no: String(matchNo),
      match_info: IPL_SCHEDULE.find((match) => match.match === matchNo) || null,
      stats,
      doc: {
        home_bets: groupedBets.home,
        away_bets: groupedBets.away,
        home_wallet: Number(config.home_wallet || 0),
        away_wallet: Number(config.away_wallet || 0),
        result: config.result || "pending"
      }
    };
  });

  return { analytics, matches };
}
