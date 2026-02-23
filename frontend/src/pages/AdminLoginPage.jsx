/**
 * AdminLoginPage.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Secure admin-only login gate.
 * Redirects to /admin on success.
 *
 * Demo credentials:
 *   admin@smartpay.com   / admin2024
 *   superadmin@smartpay.com / superadmin2024
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAdmin } from "../context/AdminContext";

function AdminLoginPage() {
    const { adminLogin } = useAdmin();
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        const result = await adminLogin(email.trim(), password);
        setLoading(false);
        if (result.success) {
            navigate("/admin");
        } else {
            setError(result.error || "Authentication failed");
        }
    };

    return (
        <div className="min-h-[85vh] flex items-center justify-center px-4">
            <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="w-full max-w-md"
            >
                {/* Card */}
                <div className="rounded-[2.5rem] border border-white/5 bg-slate-900/80 backdrop-blur-xl p-10 shadow-2xl space-y-8">

                    {/* Icon + Title */}
                    <div className="text-center space-y-4">
                        <div className="mx-auto h-16 w-16 rounded-[1.5rem] bg-gradient-to-br from-indigo-600 to-violet-700 flex items-center justify-center shadow-xl shadow-indigo-900/30">
                            <svg className="h-7 w-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                        </div>
                        <div>
                            <h1 className="text-2xl font-black text-white tracking-tight">Admin Portal</h1>
                            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-500 mt-1">
                                Smart Pay · Restricted Access
                            </p>
                        </div>
                    </div>

                    {/* Form */}
                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="space-y-2">
                            <label className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-500">
                                Admin Email
                            </label>
                            <input
                                id="admin-email"
                                type="email"
                                required
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder="admin@smartpay.com"
                                className="w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-[13px] text-white placeholder:text-slate-600 focus:border-indigo-500/50 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-500">
                                Security Key
                            </label>
                            <input
                                id="admin-password"
                                type="password"
                                required
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                placeholder="••••••••••"
                                className="w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-[13px] text-white placeholder:text-slate-600 focus:border-indigo-500/50 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
                            />
                        </div>

                        {error && (
                            <motion.div
                                initial={{ opacity: 0, y: -6 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="rounded-2xl border border-rose-500/20 bg-rose-500/10 px-5 py-3 text-[11px] font-bold text-rose-400"
                            >
                                {error}
                            </motion.div>
                        )}

                        <button
                            type="submit"
                            id="admin-login-btn"
                            disabled={loading}
                            className="w-full rounded-full bg-indigo-600 py-4 text-[11px] font-bold uppercase tracking-widest text-white shadow-2xl transition-all hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? (
                                <span className="flex items-center justify-center gap-3">
                                    <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Authenticating…
                                </span>
                            ) : "Authorize Access"}
                        </button>
                    </form>

                    {/* Hint */}
                    <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-5 space-y-1">
                        <p className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-600">Demo Credentials</p>
                        <p className="text-[10px] text-slate-500">admin@smartpay.com · admin2024</p>
                        <p className="text-[10px] text-slate-500">superadmin@smartpay.com · superadmin2024</p>
                    </div>
                </div>
            </motion.div>
        </div>
    );
}

export default AdminLoginPage;
