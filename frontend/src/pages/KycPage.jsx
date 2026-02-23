import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUser } from "../context/UserContext";

function KycPage() {
    const { user, submitKyc, loading } = useUser();
    const navigate = useNavigate();
    const [idNumber, setIdNumber] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        if (!idNumber.trim()) {
            setError("Identity Number is required");
            return;
        }

        const result = await submitKyc(idNumber);
        if (result.success) {
            setSuccess(true);
        } else {
            setError(result.error || "Verification failed");
        }
    };

    if (user?.kyc_status === "approved") {
        return (
            <div className="flex min-h-[70vh] flex-col items-center justify-center space-y-8 text-center px-6">
                <div className="rounded-[2.5rem] bg-emerald-500/10 p-8 border border-emerald-500/20 shadow-2xl">
                    <svg className="h-16 w-16 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                </div>
                <div className="space-y-3">
                    <h2 className="text-3xl font-black text-white">Verification Approved.</h2>
                    <p className="max-w-md text-[11px] font-bold uppercase tracking-[0.3em] text-slate-500">
                        "Your identity node is now synchronized with standard protocols."
                    </p>
                </div>
                <button
                    onClick={() => navigate("/shop")}
                    className="rounded-full bg-indigo-600 px-10 py-4 text-[11px] font-bold uppercase tracking-widest text-white shadow-2xl transition-all hover:bg-indigo-500"
                >
                    Return to Terminal
                </button>
            </div>
        );
    }

    if (success || user?.kyc_status === "pending") {
        return (
            <div className="flex min-h-[70vh] flex-col items-center justify-center space-y-8 text-center px-6">
                <div className="rounded-[2.5rem] bg-orange-500/10 p-8 border border-orange-500/20 shadow-2xl animate-pulse">
                    <svg className="h-16 w-16 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                </div>
                <div className="space-y-3">
                    <h2 className="text-3xl font-black text-white">Verification Pending.</h2>
                    <p className="max-w-md text-[11px] font-bold uppercase tracking-[0.3em] text-slate-500">
                        "Initial validation complete. Neural scoring in progress."
                    </p>
                </div>
                <button
                    onClick={() => navigate("/shop")}
                    className="rounded-full border border-white/5 bg-white/5 px-10 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 shadow-sm hover:text-white"
                >
                    Back to Terminal
                </button>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-2xl py-12 px-4">
            <div className="pinterest-glass relative overflow-hidden rounded-[3rem] p-12 border-white/5 shadow-2xl bg-slate-900/60">
                <div className="relative mb-12 text-center">
                    <h1 className="text-3xl font-black tracking-tight text-white mb-4">Identity Sync.</h1>
                    <p className="mx-auto max-w-xs text-[10px] font-bold uppercase tracking-[0.3em] text-slate-500">
                        Initialize global procurement features via secure verification
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="relative space-y-10">
                    <div className="space-y-3">
                        <label className="ml-2 block text-[9px] font-bold uppercase tracking-[0.4em] text-indigo-400">
                            Protocol Type
                        </label>
                        <select className="glass-input appearance-none cursor-pointer">
                            <option>Government Issued ID</option>
                            <option>Passport Authentication</option>
                            <option>Neural Certificate</option>
                        </select>
                    </div>

                    <div className="space-y-3">
                        <label className="ml-2 block text-[9px] font-bold uppercase tracking-[0.4em] text-indigo-400">
                            Identity Vector
                        </label>
                        <input
                            type="text"
                            value={idNumber}
                            onChange={(e) => setIdNumber(e.target.value)}
                            placeholder="Aadhaar / Passport Number"
                            className="glass-input"
                        />
                    </div>

                    <div className="space-y-3">
                        <label className="ml-2 block text-[9px] font-bold uppercase tracking-[0.4em] text-indigo-400">
                            Document Capture
                        </label>
                        <div className="group relative flex h-40 w-full items-center justify-center rounded-[2rem] border-2 border-dashed border-white/5 bg-white/5 transition-all hover:bg-white/10 hover:border-white/20">
                            <input type="file" className="absolute inset-0 z-10 cursor-pointer opacity-0" />
                            <div className="flex flex-col items-center text-slate-600 group-hover:text-indigo-400">
                                <svg className="h-10 w-10 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                <span className="text-[9px] font-black uppercase tracking-[0.3em]">Initialize Upload</span>
                            </div>
                        </div>
                    </div>

                    {error && (
                        <div className="rounded-2xl bg-orange-500/10 px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-orange-400 border border-orange-500/20">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-full bg-indigo-600 py-5 text-[11px] font-bold uppercase tracking-widest text-white shadow-2xl transition-all hover:bg-indigo-500"
                    >
                        {loading ? "Syncing Identity..." : "Verify Identity Portal"}
                    </button>

                    <div className="flex items-center justify-center gap-4 py-2">
                        <div className="h-px flex-1 bg-white/5" />
                        <p className="text-[8px] font-black text-slate-700 uppercase tracking-[0.5em]">
                            Bank-Grade Security
                        </p>
                        <div className="h-px flex-1 bg-white/5" />
                    </div>
                </form>
            </div>
        </div>
    );
}

export default KycPage;
