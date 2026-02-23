/**
 * AdminDashboard.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Real-Time Analytics Dashboard for Smart Pay BNPL.
 *
 * Panels:
 *   1. KPI Cards     – Total Approved, Rejected, Users, KYC Rate
 *   2. Pie Chart     – K-Means user segment distribution (Gold / Silver / High-Risk)
 *   3. Bar Chart     – Approved vs Rejected transactions over 8 weeks
 *   4. Donut Chart   – KYC status breakdown
 *   5. System Health – AI Firewall latency, model status, last-refresh timer
 *
 * All charts use Recharts (already installed).
 * Auto-refreshes every 60 s via AdminContext.
 */

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
    PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
    BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";
import { useAdmin } from "../context/AdminContext";

// ─────────────────────────────────────────────────────────────────────────────
// DESIGN TOKENS
// ─────────────────────────────────────────────────────────────────────────────

const SEG_COLORS = {
    "Gold": "#f59e0b",
    "Silver": "#6366f1",
    "High-Risk": "#f43f5e",
};

const CHART_STYLE = {
    background: "transparent",
    fontFamily: "inherit",
};

const TOOLTIP_STYLE = {
    background: "rgba(15,18,28,0.95)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: "1rem",
    padding: "10px 16px",
    fontSize: "11px",
    fontWeight: 700,
    color: "#e2e8f0",
    boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
};

// ─────────────────────────────────────────────────────────────────────────────
// KPI CARD
// ─────────────────────────────────────────────────────────────────────────────
function KpiCard({ label, value, sub, accent, icon }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[2rem] border border-white/5 bg-slate-900/60 p-7 shadow-2xl flex flex-col gap-4"
        >
            <div className="flex items-start justify-between">
                <div className={`h-10 w-10 rounded-2xl flex items-center justify-center ${accent}`}>
                    {icon}
                </div>
                {sub != null && (
                    <span className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-600 border border-white/5 px-3 py-1 rounded-full">
                        {sub}
                    </span>
                )}
            </div>
            <div>
                <p className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-500 mb-1.5">{label}</p>
                <p className="text-3xl font-black text-white">{value ?? "—"}</p>
            </div>
        </motion.div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// CHART CARD WRAPPER
// ─────────────────────────────────────────────────────────────────────────────
function ChartCard({ title, subtitle, children, className = "" }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className={`rounded-[2.5rem] border border-white/5 bg-slate-900/60 p-8 shadow-2xl ${className}`}
        >
            <div className="mb-6">
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">{title}</p>
                {subtitle && (
                    <p className="text-[9px] text-slate-600 mt-1 font-medium">{subtitle}</p>
                )}
            </div>
            {children}
        </motion.div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// CUSTOM TOOLTIP
// ─────────────────────────────────────────────────────────────────────────────
function DarkTooltip({ active, payload, label }) {
    if (!active || !payload?.length) return null;
    return (
        <div style={TOOLTIP_STYLE}>
            {label && <p className="text-slate-400 mb-1 text-[10px]">{label}</p>}
            {payload.map((p, i) => (
                <p key={i} style={{ color: p.fill || p.color }}>
                    {p.name}: <strong>{p.value}</strong>
                </p>
            ))}
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM HEALTH PANEL
// ─────────────────────────────────────────────────────────────────────────────
function SystemHealth({ stats, lastRefresh, refreshStats, statsLoading, countdownSec }) {
    const latency = stats?.ai_latency_ms ?? null;
    const modelsLive = stats?.models_live ?? false;
    const ts = stats?.timestamp ?? null;

    const latencyColor =
        latency == null ? "text-slate-500"
            : latency < 50 ? "text-emerald-400"
                : latency < 200 ? "text-amber-400"
                    : "text-rose-400";

    const latencyLabel =
        latency == null ? "Unknown"
            : latency < 50 ? "Excellent"
                : latency < 200 ? "Nominal"
                    : "Degraded";

    const indicators = [
        {
            label: "AI Firewall",
            status: modelsLive,
            ok: modelsLive,
            detail: modelsLive ? "RF + IsoForest online" : "Models not loaded",
        },
        {
            label: "Inference Latency",
            status: latency != null,
            ok: latency != null && latency < 200,
            detail: latency != null ? `${latency} ms — ${latencyLabel}` : "N/A",
        },
        {
            label: "K-Means Clustering",
            status: !!stats?.segments,
            ok: !!stats?.segments,
            detail: stats?.segments ? "3 clusters active" : "Unavailable",
        },
        {
            label: "Django DB Proxy",
            status: stats?.loan_summary?.total > 0,
            ok: stats?.loan_summary?.total > 0,
            detail: stats?.loan_summary?.total > 0 ? "Live data" : "Synthetic fallback",
        },
    ];

    return (
        <ChartCard title="System Health" subtitle="AI Firewall · Model Pipeline · Data Source">
            <div className="space-y-4">
                {indicators.map((ind, i) => (
                    <div key={i} className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className={`h-2 w-2 rounded-full ${ind.ok ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
                            <span className="text-[10px] font-bold text-slate-300">{ind.label}</span>
                        </div>
                        <span className={`text-[9px] font-bold uppercase tracking-widest ${ind.ok ? "text-emerald-400" : "text-rose-400"}`}>
                            {ind.detail}
                        </span>
                    </div>
                ))}
            </div>

            <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-between">
                <div>
                    <p className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-600">Next Refresh</p>
                    <p className="text-sm font-black text-white mt-0.5">{countdownSec}s</p>
                </div>
                <button
                    onClick={refreshStats}
                    disabled={statsLoading}
                    className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-5 py-2.5 text-[9px] font-black uppercase tracking-[0.3em] text-slate-400 transition-all hover:text-white hover:bg-white/10 disabled:opacity-50"
                >
                    <svg className={`h-3 w-3 ${statsLoading ? "animate-spin" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Refresh
                </button>
            </div>

            {ts && (
                <p className="text-[8px] text-slate-700 mt-3 font-mono">
                    Last sync: {new Date(ts).toLocaleTimeString()}
                </p>
            )}
        </ChartCard>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN DASHBOARD
// ─────────────────────────────────────────────────────────────────────────────
function AdminDashboard() {
    const navigate = useNavigate();
    const {
        admin, isAdmin, stats, statsLoading, statsError,
        lastRefresh, refreshStats, adminLogout, REFRESH_MS,
    } = useAdmin();

    // Countdown timer to next auto-refresh
    const [countdownSec, setCountdownSec] = useState(REFRESH_MS / 1000);

    useEffect(() => {
        if (!isAdmin) {
            navigate("/admin/login");
            return;
        }
        // Reset countdown whenever stats refreshes
        setCountdownSec(REFRESH_MS / 1000);
        const tick = setInterval(() => {
            setCountdownSec(s => (s <= 1 ? REFRESH_MS / 1000 : s - 1));
        }, 1000);
        return () => clearInterval(tick);
    }, [isAdmin, navigate, lastRefresh, REFRESH_MS]);

    // ── Derived chart data ─────────────────────────────────────────────────────
    const segmentData = stats?.segments
        ? Object.entries(stats.segments).map(([name, value]) => ({ name, value }))
        : [];

    const trendData = stats?.trend ?? [];

    const kycData = stats?.kyc_summary
        ? [
            { name: "Approved", value: stats.kyc_summary.approved, fill: "#10b981" },
            { name: "Pending", value: stats.kyc_summary.pending, fill: "#f59e0b" },
            { name: "Rejected", value: stats.kyc_summary.rejected, fill: "#f43f5e" },
        ]
        : [];

    const ls = stats?.loan_summary ?? {};

    // ─────────────────────────────────────────────────────────────────────────────
    return (
        <div className="space-y-10 pb-20">

            {/* ── Header ──────────────────────────────────────────────────────────── */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-black text-white tracking-tight">
                        Intelligence <span className="text-indigo-400">Control Room</span>
                    </h1>
                    <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-slate-500 mt-1">
                        Real-Time Admin Analytics · Smart Pay BNPL
                    </p>
                </div>
                <div className="flex items-center gap-4">
                    {/* Admin badge */}
                    <div className="flex items-center gap-3 rounded-full border border-indigo-500/20 bg-indigo-500/5 px-5 py-2.5">
                        <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-300">
                            {admin?.role === "superadmin" ? "Superadmin" : "Admin"}
                        </span>
                    </div>
                    <button
                        onClick={adminLogout}
                        className="rounded-full border border-white/5 px-5 py-2.5 text-[9px] font-black uppercase tracking-[0.2em] text-slate-500 hover:text-rose-400 transition-colors"
                    >
                        Exit
                    </button>
                </div>
            </div>

            {/* ── Error banner ───────────────────────────────────────────────────── */}
            <AnimatePresence>
                {statsError && (
                    <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="rounded-2xl border border-amber-500/20 bg-amber-500/5 px-6 py-4 text-[10px] font-bold text-amber-400"
                    >
                        ⚠ {statsError} — Displaying synthetic data
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── KPI CARDS ───────────────────────────────────────────────────────── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
                <KpiCard
                    label="Approved Loans"
                    value={ls.approved?.toLocaleString() ?? "—"}
                    sub={ls.total ? `${Math.round(ls.approved / ls.total * 100)}% rate` : null}
                    accent="bg-emerald-500/10"
                    icon={<svg className="h-5 w-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
                />
                <KpiCard
                    label="Rejected Loans"
                    value={ls.rejected?.toLocaleString() ?? "—"}
                    sub={ls.total ? `${Math.round(ls.rejected / ls.total * 100)}% rate` : null}
                    accent="bg-rose-500/10"
                    icon={<svg className="h-5 w-5 text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
                />
                <KpiCard
                    label="Total Users"
                    value={stats?.total_users?.toLocaleString() ?? "—"}
                    sub="registered"
                    accent="bg-indigo-500/10"
                    icon={<svg className="h-5 w-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
                />
                <KpiCard
                    label="AI Latency"
                    value={stats?.ai_latency_ms != null ? `${stats.ai_latency_ms} ms` : "—"}
                    sub={stats?.models_live ? "models live" : "models offline"}
                    accent={stats?.ai_latency_ms < 100 ? "bg-cyan-500/10" : "bg-amber-500/10"}
                    icon={<svg className="h-5 w-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>}
                />
            </div>

            {/* ── CHARTS ROW 1: Segment Pie + Bar Trend ──────────────────────────── */}
            <div className="grid md:grid-cols-[1fr,1.8fr] gap-6">

                {/* Segment Pie Chart */}
                <ChartCard
                    title="User Segments · K-Means"
                    subtitle="Gold / Silver / High-Risk distribution"
                >
                    {statsLoading && !stats ? (
                        <div className="flex items-center justify-center h-48">
                            <div className="h-8 w-8 border-[3px] border-white/5 border-t-indigo-500 rounded-full animate-spin" />
                        </div>
                    ) : segmentData.length === 0 ? (
                        <p className="text-center text-slate-600 text-[10px] py-16">No segment data</p>
                    ) : (
                        <>
                            <ResponsiveContainer width="100%" height={240}>
                                <PieChart style={CHART_STYLE}>
                                    <Pie
                                        data={segmentData}
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={90}
                                        innerRadius={50}
                                        dataKey="value"
                                        paddingAngle={3}
                                        strokeWidth={0}
                                    >
                                        {segmentData.map((entry, i) => (
                                            <Cell key={i} fill={SEG_COLORS[entry.name] ?? "#6366f1"} />
                                        ))}
                                    </Pie>
                                    <Tooltip content={<DarkTooltip />} />
                                </PieChart>
                            </ResponsiveContainer>

                            {/* Legend */}
                            <div className="flex flex-col gap-3 mt-4">
                                {segmentData.map((seg, i) => (
                                    <div key={i} className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="h-2.5 w-2.5 rounded-full" style={{ background: SEG_COLORS[seg.name] }} />
                                            <span className="text-[10px] font-bold text-slate-300">{seg.name}</span>
                                        </div>
                                        <span className="text-[11px] font-black text-white">{seg.value}</span>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </ChartCard>

                {/* Bar Chart — Weekly Trend */}
                <ChartCard
                    title="Loan Decision Trend"
                    subtitle="Approved vs Rejected · Last 8 weeks"
                >
                    {statsLoading && !stats ? (
                        <div className="flex items-center justify-center h-48">
                            <div className="h-8 w-8 border-[3px] border-white/5 border-t-indigo-500 rounded-full animate-spin" />
                        </div>
                    ) : trendData.length === 0 ? (
                        <p className="text-center text-slate-600 text-[10px] py-16">No trend data</p>
                    ) : (
                        <ResponsiveContainer width="100%" height={280}>
                            <BarChart data={trendData} barGap={4} style={CHART_STYLE}
                                margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.04)" />
                                <XAxis
                                    dataKey="label"
                                    tick={{ fontSize: 9, fill: "#64748b", fontWeight: 700, letterSpacing: "0.05em" }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fontSize: 9, fill: "#64748b", fontWeight: 700 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip content={<DarkTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                                <Bar dataKey="approved" name="Approved" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={36} />
                                <Bar dataKey="rejected" name="Rejected" fill="#f43f5e" radius={[6, 6, 0, 0]} maxBarSize={36} />
                            </BarChart>
                        </ResponsiveContainer>
                    )}

                    {/* Bar Legend */}
                    <div className="flex items-center gap-6 mt-4">
                        {[["#6366f1", "Approved"], ["#f43f5e", "Rejected"]].map(([color, label], i) => (
                            <div key={i} className="flex items-center gap-2">
                                <div className="h-2 w-4 rounded-sm" style={{ background: color }} />
                                <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">{label}</span>
                            </div>
                        ))}
                    </div>
                </ChartCard>
            </div>

            {/* ── CHARTS ROW 2: KYC Donut + System Health ────────────────────────── */}
            <div className="grid md:grid-cols-[1fr,1.4fr] gap-6">

                {/* KYC Donut */}
                <ChartCard
                    title="KYC Verification Status"
                    subtitle="Approved · Pending · Rejected"
                >
                    {kycData.length === 0 ? (
                        <p className="text-center text-slate-600 text-[10px] py-16">No KYC data</p>
                    ) : (
                        <>
                            <ResponsiveContainer width="100%" height={220}>
                                <PieChart style={CHART_STYLE}>
                                    <Pie
                                        data={kycData}
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={80}
                                        innerRadius={44}
                                        dataKey="value"
                                        paddingAngle={3}
                                        strokeWidth={0}
                                    >
                                        {kycData.map((entry, i) => (
                                            <Cell key={i} fill={entry.fill} />
                                        ))}
                                    </Pie>
                                    <Tooltip content={<DarkTooltip />} />
                                </PieChart>
                            </ResponsiveContainer>

                            <div className="grid grid-cols-3 gap-4 mt-4">
                                {kycData.map((d, i) => (
                                    <div key={i} className="text-center">
                                        <div className="h-1.5 w-8 rounded-full mx-auto mb-2" style={{ background: d.fill }} />
                                        <p className="text-xl font-black text-white">{d.value}</p>
                                        <p className="text-[8px] font-bold uppercase tracking-widest text-slate-500 mt-0.5">{d.name}</p>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </ChartCard>

                {/* System Health */}
                <SystemHealth
                    stats={stats}
                    lastRefresh={lastRefresh}
                    refreshStats={refreshStats}
                    statsLoading={statsLoading}
                    countdownSec={countdownSec}
                />
            </div>

            {/* ── Footer watermark ────────────────────────────────────────────────── */}
            <p className="text-center text-[8px] font-bold uppercase tracking-[0.4em] text-slate-700">
                Smart Pay Admin · Data refreshes every {REFRESH_MS / 1000}s ·{" "}
                K-Means Clustering · RF Classifier · Isolation Forest
            </p>
        </div>
    );
}

export default AdminDashboard;
