import { useNavigate } from "react-router-dom";
import { useUser } from "../context/UserContext";
import Marquee from "../components/Marquee";
import SpendingInsights from "../components/SpendingInsights";
import PaymentRoadmap from "../components/PaymentRoadmap";
import { motion } from "framer-motion";

function HomePage() {
  const { isAuthenticated, user, creditLimit } = useUser();
  const navigate = useNavigate();

  return (
    <div className="space-y-16 pb-20">
      <Marquee />

      {/* Dark Glassmorphism Hero */}
      <section className="relative overflow-hidden rounded-[3rem] border border-white/5 bg-slate-900/60 p-10 md:p-14 shadow-2xl backdrop-blur-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-12">
          <div className="max-w-xl space-y-6">
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-white">
              AI-Powered <br />
              <span className="text-cyan-400">Credit Firewall.</span>
            </h1>
            <p className="text-sm font-medium text-slate-400 leading-relaxed max-w-sm">
              Real-time risk analysis and automated eligibility scoring for high-integrity split payments.
            </p>
            <div className="pt-4">
              <button
                onClick={() => navigate("/shop")}
                className="rounded-full bg-indigo-600 px-8 py-3.5 text-[11px] font-bold uppercase tracking-widest text-white shadow-xl shadow-indigo-900/20 transition-all hover:bg-indigo-500 hover:scale-[1.02] active:scale-[0.98]"
              >
                Initialize Terminal
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-5 w-full md:w-auto">
            <div className="pinterest-glass rounded-[2rem] p-6 min-w-[180px]">
              <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-2">Available Access</p>
              <div className="flex items-baseline gap-1">
                <span className="text-[10px] font-bold text-slate-500">₹</span>
                <p className="text-2xl font-black text-white">{(creditLimit || 75000).toLocaleString()}</p>
              </div>
            </div>
            <div className="pinterest-glass rounded-[2rem] p-6 min-w-[180px]">
              <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-2">KYC Status</p>
              <div className="flex items-center gap-3">
                <div className={`h-2 w-2 rounded-full ${user?.kyc_status === 'approved' ? 'bg-emerald-400' : 'bg-orange-400'} animate-pulse`} />
                <p className={`text-[10px] font-bold uppercase tracking-widest ${user?.kyc_status === 'approved' ? 'text-emerald-400' : 'text-orange-400'}`}>
                  {user?.kyc_status || 'Pending'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Subtle decorative blob */}
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-indigo-500/10 blur-[100px]" />
      </section>

      {isAuthenticated && (
        <div className="grid gap-10 md:grid-cols-[1.6fr,1.1fr] max-w-7xl mx-auto">
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <SpendingInsights />
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <PaymentRoadmap />
          </motion.section>
        </div>
      )}

      {/* Protocol Description */}
      <section className="py-12 text-center max-w-3xl mx-auto space-y-6">
        <div className="mx-auto h-px w-20 bg-white/5" />
        <h2 className="text-[10px] font-bold uppercase tracking-[0.4em] text-cyan-400/60">Security Documentation</h2>
        <p className="text-sm font-medium text-slate-500 leading-relaxed italic">
          "Operating enterprise-grade financial infrastructure with low-latency neural scoring.
          Smart Pay ensures transaction integrity and automated risk management across the global node network."
        </p>
      </section>
    </div>
  );
}

export default HomePage;
