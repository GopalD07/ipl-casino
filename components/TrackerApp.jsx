"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip
);

function fmt(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

function fmtSigned(value) {
  const num = Number(value || 0);
  return `${num >= 0 ? "+" : "-"}$${Math.abs(num).toFixed(2)}`;
}

function teamPnl(stats, side) {
  const total = Number(stats?.total_placed || 0);
  const win = Number(stats?.[side]?.win || 0);
  return win - total;
}

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

function SectionHeader({ eyebrow, title, action }) {
  return (
    <div className="section-header">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h2>{title}</h2>
      </div>
      {action}
    </div>
  );
}

function KpiCard({ label, value, tone = "neutral", subtext }) {
  return (
    <div className={`kpi-card ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {subtext ? <small>{subtext}</small> : null}
    </div>
  );
}

export default function TrackerApp() {
  const [activeTab, setActiveTab] = useState("arena");
  const [schedule, setSchedule] = useState([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedMatchNo, setSelectedMatchNo] = useState(null);
  const [matchData, setMatchData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [allMatches, setAllMatches] = useState([]);
  const [activeSide, setActiveSide] = useState("");
  const [placed, setPlaced] = useState("");
  const [win, setWin] = useState("");
  const [walletDraft, setWalletDraft] = useState({ home_wallet: "", away_wallet: "" });
  const [walletOpen, setWalletOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const matchesForDate = useMemo(
    () => schedule.filter((match) => match.date === selectedDate),
    [schedule, selectedDate]
  );

  const currentMatch = useMemo(() => {
    if (!matchData?.match_info) {
      return matchesForDate[0] || null;
    }
    return matchData.match_info;
  }, [matchData, matchesForDate]);

  useEffect(() => {
    async function bootstrap() {
      setLoading(true);
      try {
        const [scheduleRes, analyticsRes] = await Promise.all([
          fetch("/api/schedule"),
          fetch("/api/analytics")
        ]);

        const scheduleJson = await scheduleRes.json();
        const analyticsJson = await analyticsRes.json();

        setSchedule(scheduleJson);
        setAnalytics(analyticsJson.analytics || null);
        setAllMatches(analyticsJson.matches || []);

        const initialDate = scheduleJson.find((match) => match.date === todayDate())?.date || scheduleJson[0]?.date || "";
        if (initialDate) {
          const initialMatch = scheduleJson.find((match) => match.date === initialDate)?.match || null;
          setSelectedDate(initialDate);
          setSelectedMatchNo(initialMatch);
        }
      } catch (error) {
        setMessage("Failed to load project data.");
      } finally {
        setLoading(false);
      }
    }

    bootstrap();
  }, []);

  useEffect(() => {
    if (!selectedDate || !matchesForDate.length) {
      setMatchData(null);
      return;
    }

    const fallback = matchesForDate.find((match) => match.match === selectedMatchNo) || matchesForDate[0];
    loadMatch(fallback.match);
  }, [selectedDate, selectedMatchNo]);

  async function loadAnalytics() {
    const response = await fetch("/api/analytics");
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Failed to load analytics.");
    }
    setAnalytics(data.analytics || null);
    setAllMatches(data.matches || []);
  }

  async function loadMatch(matchNo) {
    try {
      const response = await fetch(`/api/match/${matchNo}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to load match.");
      }
      setSelectedMatchNo(Number(matchNo));
      setMatchData(data);
      setActiveSide("");
      setPlaced("");
      setWin("");
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function withRefresh(task, successMessage) {
    try {
      await task();
      await Promise.all([
        currentMatch ? loadMatch(currentMatch.match) : Promise.resolve(),
        loadAnalytics()
      ]);
      setMessage(successMessage);
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function saveWallets() {
    if (!currentMatch) {
      return;
    }

    await withRefresh(async () => {
      const response = await fetch(`/api/match/${currentMatch.match}/wallet`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          home_wallet: Number(walletDraft.home_wallet || 0),
          away_wallet: Number(walletDraft.away_wallet || 0)
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save wallets.");
      }
      setWalletOpen(false);
    }, "Wallets updated.");
  }

  async function placeBet() {
    if (!currentMatch || !activeSide) {
      setMessage("Select a team first.");
      return;
    }

    await withRefresh(async () => {
      const response = await fetch(`/api/match/${currentMatch.match}/bet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          side: activeSide,
          placed: Number(placed),
          win: Number(win)
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to add bet.");
      }
    }, "Bet added.");
  }

  async function deleteBet(side, betId) {
    await withRefresh(async () => {
      const response = await fetch(`/api/match/${currentMatch.match}/bet/${side}/${betId}`, {
        method: "DELETE"
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to delete bet.");
      }
    }, "Bet removed.");
  }

  async function setResult(result) {
    await withRefresh(async () => {
      const response = await fetch(`/api/match/${currentMatch.match}/result`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to update result.");
      }
    }, result === "pending" ? "Match reopened." : "Match result updated.");
  }

  async function resetAll() {
    const confirmed = window.confirm("Reset all bets and wallets?");
    if (!confirmed) {
      return;
    }

    await withRefresh(async () => {
      const response = await fetch("/api/reset", { method: "POST" });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to reset data.");
      }
    }, "All data reset.");
  }

  const uniqueDates = [...new Set(schedule.map((match) => match.date))];
  const selectedMatchDoc = matchData?.doc;
  const selectedStats = matchData?.stats;
  const odd = Number(placed) > 0 ? Number(win || 0) / Number(placed || 1) : 0;

  const pnlLineData = {
    labels: analytics?.cumulative_pnl?.map((item) => item.label) || [],
    datasets: [
      {
        label: "P&L",
        data: analytics?.cumulative_pnl?.map((item) => item.value) || [],
        borderColor: "#00e5ff",
        backgroundColor: "rgba(0,229,255,0.18)",
        fill: true,
        tension: 0.35
      }
    ]
  };

  const resultDonutData = {
    labels: ["Wins", "Losses", "Pending"],
    datasets: [
      {
        data: [analytics?.wins || 0, analytics?.losses || 0, analytics?.pending || 0],
        backgroundColor: ["#10b981", "#f43f5e", "#fbbf24"],
        borderWidth: 0
      }
    ]
  };

  const stakeBarData = {
    labels: allMatches.map((item) => `M${item.match_no}`),
    datasets: [
      {
        label: "Home",
        data: allMatches.map((item) => item.stats.home.placed),
        backgroundColor: "rgba(0,229,255,0.65)"
      },
      {
        label: "Away",
        data: allMatches.map((item) => item.stats.away.placed),
        backgroundColor: "rgba(236,28,36,0.65)"
      }
    ]
  };

  return (
    <main className="page-shell">
      <header className="topbar">
        <div>
          <div className="brand-mark">IPL</div>
          <div className="brand-copy">
            <p className="eyebrow">Next.js Clone</p>
            <h1>IPL 2026 Bet Tracker</h1>
            <div className="header-meta">
              <span>70-match schedule</span>
              <span>Frontend + API on one Vercel app</span>
            </div>
          </div>
        </div>
        <div className="header-pnl">
          <span>Net P&L</span>
          <strong className={(analytics?.net_pnl || 0) >= 0 ? "positive" : "negative"}>
            {fmtSigned(analytics?.net_pnl || 0)}
          </strong>
        </div>
      </header>

      <nav className="tab-row">
        {["arena", "analytics", "history", "schedule"].map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => setActiveTab(tab)}
            type="button"
          >
            {tab}
          </button>
        ))}
      </nav>

      {message ? <div className="notice">{message}</div> : null}

      {loading ? <div className="empty-state">Loading project…</div> : null}

      {!loading && activeTab === "arena" ? (
        <section className="content-section">
          <SectionHeader
            eyebrow="Match Arena"
            title="Select a date and manage bets"
            action={
              <button className="ghost-btn" type="button" onClick={resetAll}>
                Reset All
              </button>
            }
          />

          <div className="date-row">
            {uniqueDates.map((date) => (
              <button
                key={date}
                type="button"
                className={selectedDate === date ? "active" : ""}
                onClick={() => {
                  setSelectedDate(date);
                  setSelectedMatchNo(schedule.find((match) => match.date === date)?.match || null);
                }}
              >
                {new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric"
                })}
              </button>
            ))}
          </div>

          {!matchesForDate.length ? <div className="empty-state">No match on this date.</div> : null}

          {matchesForDate.length > 1 ? (
            <div className="match-switcher">
              {matchesForDate.map((match) => (
                <button
                  key={match.match}
                  type="button"
                  className={currentMatch?.match === match.match ? "active" : ""}
                  onClick={() => loadMatch(match.match)}
                >
                  {match.time} · {match.home_abbr} vs {match.away_abbr}
                </button>
              ))}
            </div>
          ) : null}

          {currentMatch && selectedMatchDoc && selectedStats ? (
            <>
              <section
                className="banner-card"
                style={{
                  background: `linear-gradient(135deg, ${currentMatch.home_color}33, rgba(7,7,16,0.92) 45%, rgba(7,7,16,0.92) 55%, ${currentMatch.away_color}33)`
                }}
              >
                <div>
                  <span style={{ color: currentMatch.home_color }}>{currentMatch.home_abbr}</span>
                  <p>{currentMatch.home}</p>
                </div>
                <div className="banner-middle">
                  <small>Match {currentMatch.match}</small>
                  <strong>VS</strong>
                  <p>
                    {currentMatch.day} · {currentMatch.time} · {currentMatch.venue}
                  </p>
                </div>
                <div className="align-right">
                  <span style={{ color: currentMatch.away_color }}>{currentMatch.away_abbr}</span>
                  <p>{currentMatch.away}</p>
                </div>
              </section>

              <div className="wallet-grid">
                <article className="wallet-card">
                  <span>{currentMatch.home_abbr} Wallet</span>
                  <strong style={{ color: currentMatch.home_color }}>{fmt(selectedMatchDoc.home_wallet)}</strong>
                  <small>{fmt(selectedStats.home_wallet_left)} left</small>
                </article>
                <article className="wallet-card">
                  <span>{currentMatch.away_abbr} Wallet</span>
                  <strong style={{ color: currentMatch.away_color }}>{fmt(selectedMatchDoc.away_wallet)}</strong>
                  <small>{fmt(selectedStats.away_wallet_left)} left</small>
                </article>
                <button
                  type="button"
                  className="wallet-edit"
                  onClick={() => {
                    setWalletDraft({
                      home_wallet: String(selectedMatchDoc.home_wallet || ""),
                      away_wallet: String(selectedMatchDoc.away_wallet || "")
                    });
                    setWalletOpen(true);
                  }}
                >
                  Edit Wallets
                </button>
              </div>

              <div className="team-grid">
                {[
                  ["home", currentMatch.home_abbr, currentMatch.home, currentMatch.home_color],
                  ["away", currentMatch.away_abbr, currentMatch.away, currentMatch.away_color]
                ].map(([side, abbr, name, color]) => (
                  <button
                    key={side}
                    type="button"
                    className={`team-button ${activeSide === side ? "selected" : ""}`}
                    style={{ background: `linear-gradient(135deg, ${color}, #111827)` }}
                    onClick={() => setActiveSide(side)}
                  >
                    <strong>{abbr}</strong>
                    <span>{name}</span>
                    <small>Bet on this team</small>
                  </button>
                ))}
              </div>

              <section className="bet-form">
                <div>
                  <label>Placed Amount</label>
                  <input value={placed} onChange={(event) => setPlaced(event.target.value)} type="number" min="0" step="0.01" />
                </div>
                <div>
                  <label>Win Amount</label>
                  <input value={win} onChange={(event) => setWin(event.target.value)} type="number" min="0" step="0.01" />
                </div>
                <div className="bet-preview">
                  <span>Odd</span>
                  <strong>{Number.isFinite(odd) && odd > 0 ? `${odd.toFixed(3)}x` : "—"}</strong>
                  <small>Profit {fmtSigned(Number(win || 0) - Number(placed || 0))}</small>
                </div>
                <button type="button" className="primary-btn" onClick={placeBet}>
                  Place Bet
                </button>
              </section>

              <div className="table-grid">
                {[
                  ["home", currentMatch.home_abbr, currentMatch.home_color, selectedMatchDoc.home_bets, selectedStats.home],
                  ["away", currentMatch.away_abbr, currentMatch.away_color, selectedMatchDoc.away_bets, selectedStats.away]
                ].map(([side, abbr, color, bets, stats]) => (
                  <section className="data-card" key={side}>
                    <div className="card-heading">
                      <div>
                        <h3 style={{ color }}>{abbr}</h3>
                        <p>{bets.length} bets</p>
                      </div>
                      <div className="align-right">
                        <strong>{fmt(stats.win)}</strong>
                        <p>Placed {fmt(stats.placed)}</p>
                      </div>
                    </div>
                    {bets.length ? (
                      <table>
                        <thead>
                          <tr>
                            <th>ID</th>
                            <th>Placed</th>
                            <th>Win</th>
                            <th>Odd</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {bets.map((bet) => (
                            <tr key={bet.id}>
                              <td>{bet.id}</td>
                              <td>{fmt(bet.placed)}</td>
                              <td>{fmt(bet.win)}</td>
                              <td>{Number(bet.odd || 0).toFixed(3)}x</td>
                              <td>
                                <button type="button" className="delete-btn" onClick={() => deleteBet(side, bet.id)}>
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div className="empty-inline">No bets yet.</div>
                    )}
                  </section>
                ))}
              </div>

              <div className="scenario-grid">
                {[
                  ["home", currentMatch.home_abbr, currentMatch.home, currentMatch.home_color],
                  ["away", currentMatch.away_abbr, currentMatch.away, currentMatch.away_color]
                ].map(([side, abbr, name, color]) => {
                  const pnl = teamPnl(selectedStats, side);
                  return (
                    <article className="scenario-card" key={side}>
                      <span>If {abbr} wins</span>
                      <h3 style={{ color }}>
                        {abbr} · {name}
                      </h3>
                      <strong className={pnl >= 0 ? "positive" : "negative"}>{fmtSigned(pnl)}</strong>
                      <p>Total staked {fmt(selectedStats.total_placed)}</p>
                    </article>
                  );
                })}
              </div>

              <section className="result-row">
                <div>
                  <span>Match Result</span>
                  <strong>
                    {selectedStats.result === "pending"
                      ? "Pending"
                      : selectedStats.result === "void"
                        ? "Void"
                        : selectedStats.result === "home"
                          ? `${currentMatch.home_abbr} won`
                          : `${currentMatch.away_abbr} won`}
                  </strong>
                </div>
                <div className="result-actions">
                  <button type="button" onClick={() => setResult("home")}>
                    {currentMatch.home_abbr} Won
                  </button>
                  <button type="button" onClick={() => setResult("away")}>
                    {currentMatch.away_abbr} Won
                  </button>
                  <button type="button" onClick={() => setResult("void")}>
                    Void
                  </button>
                  <button type="button" onClick={() => setResult("pending")}>
                    Reopen
                  </button>
                </div>
              </section>
            </>
          ) : null}
        </section>
      ) : null}

      {!loading && activeTab === "analytics" ? (
        <section className="content-section">
          <SectionHeader eyebrow="Performance" title="Overall analytics" />
          <div className="kpi-grid">
            <KpiCard label="Total Staked" value={fmt(analytics?.total_placed || 0)} />
            <KpiCard label="Net P&L" value={fmtSigned(analytics?.net_pnl || 0)} tone={(analytics?.net_pnl || 0) >= 0 ? "positive" : "negative"} />
            <KpiCard label="ROI" value={`${analytics?.roi || 0}%`} />
            <KpiCard label="Win Rate" value={`${analytics?.win_rate || 0}%`} />
            <KpiCard label="Record" value={`${analytics?.wins || 0}W ${analytics?.losses || 0}L ${analytics?.pending || 0}P`} />
          </div>

          <div className="chart-grid">
            <div className="data-card chart-card">
              <div className="card-heading">
                <h3>Cumulative P&L</h3>
              </div>
              <Line
                data={pnlLineData}
                options={{
                  responsive: true,
                  plugins: { legend: { display: false } },
                  scales: {
                    x: { grid: { color: "rgba(255,255,255,0.05)" } },
                    y: { grid: { color: "rgba(255,255,255,0.05)" } }
                  }
                }}
              />
            </div>

            <div className="data-card chart-card">
              <div className="card-heading">
                <h3>Results Split</h3>
              </div>
              <Doughnut
                data={resultDonutData}
                options={{
                  responsive: true,
                  plugins: { legend: { position: "bottom" } },
                  cutout: "68%"
                }}
              />
            </div>
          </div>

          <div className="data-card chart-card">
            <div className="card-heading">
              <h3>Stake by Match</h3>
            </div>
            <Bar
              data={stakeBarData}
              options={{
                responsive: true,
                plugins: { legend: { position: "bottom" } },
                scales: {
                  x: { stacked: true, grid: { display: false } },
                  y: { stacked: true, grid: { color: "rgba(255,255,255,0.05)" } }
                }
              }}
            />
          </div>
        </section>
      ) : null}

      {!loading && activeTab === "history" ? (
        <section className="content-section">
          <SectionHeader eyebrow="History" title="Settled and pending matches" />
          <div className="history-list">
            {allMatches.length ? (
              allMatches.map((item) => (
                <button
                  key={item.match_no}
                  type="button"
                  className="history-row"
                  onClick={() => {
                    setSelectedDate(item.match_info?.date || "");
                    setSelectedMatchNo(Number(item.match_no));
                    setActiveTab("arena");
                  }}
                >
                  <div>
                    <strong>Match {item.match_no}</strong>
                    <p>
                      {item.match_info?.home_abbr} vs {item.match_info?.away_abbr}
                    </p>
                  </div>
                  <div>
                    <span>{item.match_info?.date}</span>
                    <p>{fmt(item.stats.total_placed)} staked</p>
                  </div>
                  <div className={(item.stats.net_pnl || 0) >= 0 ? "positive" : "negative"}>
                    {item.stats.result === "pending" ? "Pending" : fmtSigned(item.stats.net_pnl)}
                  </div>
                </button>
              ))
            ) : (
              <div className="empty-state">No match history yet.</div>
            )}
          </div>
        </section>
      ) : null}

      {!loading && activeTab === "schedule" ? (
        <section className="content-section">
          <SectionHeader eyebrow="League Schedule" title="Full 70-match fixture list" />
          <div className="schedule-grid">
            {schedule.map((match) => (
              <button
                key={match.match}
                type="button"
                className={`schedule-card ${match.is_today ? "today" : ""} ${match.is_past ? "past" : ""}`}
                onClick={() => {
                  setSelectedDate(match.date);
                  setSelectedMatchNo(match.match);
                  setActiveTab("arena");
                }}
              >
                <span>
                  Match {match.match} · {match.day} · {match.time}
                </span>
                <strong>
                  <b style={{ color: match.home_color }}>{match.home_abbr}</b> vs{" "}
                  <b style={{ color: match.away_color }}>{match.away_abbr}</b>
                </strong>
                <p>{match.venue}</p>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {walletOpen ? (
        <div className="modal-overlay" onClick={() => setWalletOpen(false)} role="presentation">
          <div className="modal-card" onClick={(event) => event.stopPropagation()} role="presentation">
            <h3>Edit Wallets</h3>
            <p>
              Set starting wallets for {currentMatch?.home_abbr} and {currentMatch?.away_abbr}.
            </p>
            <div className="modal-fields">
              <div>
                <label>{currentMatch?.home_abbr} Wallet</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={walletDraft.home_wallet}
                  onChange={(event) => setWalletDraft((current) => ({ ...current, home_wallet: event.target.value }))}
                />
              </div>
              <div>
                <label>{currentMatch?.away_abbr} Wallet</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={walletDraft.away_wallet}
                  onChange={(event) => setWalletDraft((current) => ({ ...current, away_wallet: event.target.value }))}
                />
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="ghost-btn" onClick={() => setWalletOpen(false)}>
                Cancel
              </button>
              <button type="button" className="primary-btn" onClick={saveWallets}>
                Save Wallets
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
