/**
 * AdminContext.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides admin authentication state and auto-refreshing analytics data.
 *
 * Exports:
 *   AdminProvider   – wrap the admin route subtree
 *   useAdmin()      – hook to access admin state from any child component
 *
 * State:
 *   admin           – { token, email, name, role } | null
 *   stats           – live analytics payload from /admin/stats
 *   statsLoading    – bool
 *   statsError      – string | null
 *   lastRefresh     – Date | null
 *
 * Methods:
 *   adminLogin(email, password) → { success, error? }
 *   adminLogout()
 *   refreshStats()              – manual refresh
 *
 * Auto-refresh: fetches /admin/stats every 60 seconds while admin is logged in.
 */

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from "react";

const AdminContext = createContext(null);

const AI_BASE = import.meta.env.VITE_AI_URL || "http://127.0.0.1:5000";
const REFRESH_MS = 60_000; // 60 seconds

// ─────────────────────────────────────────────────────────────────────────────

export function AdminProvider({ children }) {
    // ── Auth state ─────────────────────────────────────────────────────────────
    const [admin, setAdmin] = useState(() => {
        try {
            const raw = sessionStorage.getItem("smartpay_admin");
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });

    // ── Analytics state ────────────────────────────────────────────────────────
    const [stats, setStats] = useState(null);
    const [statsLoading, setStatsLoading] = useState(false);
    const [statsError, setStatsError] = useState(null);
    const [lastRefresh, setLastRefresh] = useState(null);

    const intervalRef = useRef(null);

    // ── Fetch stats from Flask /admin/stats ────────────────────────────────────
    const refreshStats = useCallback(async () => {
        if (!admin?.token) return;
        setStatsLoading(true);
        setStatsError(null);
        try {
            const res = await fetch(`${AI_BASE}/admin/stats`, {
                headers: {
                    Authorization: `Bearer ${admin.token}`,
                    Accept: "application/json",
                },
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            setStats(data);
            setLastRefresh(new Date());
        } catch (err) {
            setStatsError(`Unable to fetch admin stats: ${err.message}`);
        } finally {
            setStatsLoading(false);
        }
    }, [admin?.token]);

    // ── Auto-refresh loop ──────────────────────────────────────────────────────
    useEffect(() => {
        if (!admin?.token) {
            clearInterval(intervalRef.current);
            return;
        }
        // Initial fetch
        refreshStats();
        // Periodic refresh
        intervalRef.current = setInterval(refreshStats, REFRESH_MS);
        return () => clearInterval(intervalRef.current);
    }, [admin?.token, refreshStats]);

    // ── Login ──────────────────────────────────────────────────────────────────
    const adminLogin = async (email, password) => {
        try {
            const res = await fetch(`${AI_BASE}/admin/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Login failed");

            const adminObj = {
                token: data.token,
                email: data.email,
                name: data.name,
                role: data.role,
            };
            setAdmin(adminObj);
            sessionStorage.setItem("smartpay_admin", JSON.stringify(adminObj));
            return { success: true };
        } catch (err) {
            return { success: false, error: err.message };
        }
    };

    // ── Logout ─────────────────────────────────────────────────────────────────
    const adminLogout = () => {
        clearInterval(intervalRef.current);
        setAdmin(null);
        setStats(null);
        sessionStorage.removeItem("smartpay_admin");
    };

    return (
        <AdminContext.Provider
            value={{
                admin,
                isAdmin: !!admin,
                stats,
                statsLoading,
                statsError,
                lastRefresh,
                adminLogin,
                adminLogout,
                refreshStats,
                REFRESH_MS,
            }}
        >
            {children}
        </AdminContext.Provider>
    );
}

// ─────────────────────────────────────────────────────────────────────────────

export function useAdmin() {
    const ctx = useContext(AdminContext);
    if (!ctx) throw new Error("useAdmin must be used inside <AdminProvider>");
    return ctx;
}
