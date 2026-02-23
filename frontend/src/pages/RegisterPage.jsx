import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useUser } from "../context/UserContext";

function RegisterPage() {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const { signup, loading } = useUser();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const result = await signup(name, email, password);
        if (result.success) {
            navigate("/");
        } else {
            setError(result.error || "Profile initialization failed.");
        }
    };

    return (
        <div className="flex min-h-[75vh] items-center justify-center px-4">
            <div className="relative w-full max-w-md">
                <div className="pinterest-glass relative rounded-[3rem] p-12 shadow-2xl border-white/5 bg-slate-900/60">
                    <div className="mb-10 text-center">
                        <h2 className="text-3xl font-black tracking-tight text-white mb-2">
                            Register.
                        </h2>
                        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-500">
                            Initialize Secure BNPL Identity
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-8">
                        <div className="space-y-3">
                            <label className="ml-2 block text-[9px] font-bold uppercase tracking-[0.3em] text-indigo-400">
                                Legal Name
                            </label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="GAYATRI"
                                className="glass-input shadow-sm"
                                required
                            />
                        </div>
                        <div className="space-y-3">
                            <label className="ml-2 block text-[9px] font-bold uppercase tracking-[0.3em] text-indigo-400">
                                Identity Matrix
                            </label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="identity@domain.com"
                                className="glass-input shadow-sm"
                                required
                            />
                        </div>
                        <div className="space-y-3">
                            <label className="ml-2 block text-[9px] font-bold uppercase tracking-[0.3em] text-indigo-400">
                                Security Shield
                            </label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="glass-input shadow-sm"
                                required
                            />
                        </div>

                        {error && (
                            <div className="rounded-2xl bg-orange-500/10 px-5 py-4 text-[9px] font-bold uppercase tracking-widest text-orange-400 border border-orange-500/20" role="alert">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-full bg-indigo-600 py-4 text-[11px] font-bold uppercase tracking-widest text-white shadow-2xl transition-all hover:bg-indigo-500 active:scale-95"
                        >
                            {loading ? "Initializing..." : "Register Profile"}
                        </button>
                    </form>

                    <div className="mt-10 text-center">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                            Already Authorized?{" "}
                            <Link to="/login" className="text-indigo-400 hover:text-white">
                                Sign In
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default RegisterPage;
