import { motion } from "framer-motion";

function PaymentRoadmap() {
    const roadmap = [
        { label: "Pay Today", percent: "33%", desc: "Initial Downpayment" },
        { label: "Month 2", percent: "33%", desc: "Automatic Balance" },
        { label: "Month 3", percent: "34%", desc: "Final Settlement" },
    ];

    return (
        <div className="pinterest-glass rounded-[3rem] p-10 h-full flex flex-col justify-between shadow-2xl">
            <div className="mb-10">
                <h3 className="text-xl font-black text-white tracking-tight">Payment Roadmap</h3>
                <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-500">Scheduled Installment Structure</p>
            </div>

            <div className="relative space-y-10 pl-10 flex-1 flex flex-col justify-center">
                {/* Vertical Line */}
                <div className="absolute left-[13px] top-4 bottom-4 w-px bg-gradient-to-b from-white/10 via-white/10 to-transparent" />

                {roadmap.map((step, i) => (
                    <motion.div
                        initial={{ opacity: 0, x: -10 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.15 }}
                        key={i}
                        className="relative flex items-center justify-between"
                    >
                        {/* Dot */}
                        <div className="absolute -left-[30px] h-2 w-2 rounded-full border-2 border-slate-900 bg-indigo-500 shadow-lg shadow-indigo-500/40" />

                        <div>
                            <p className="text-sm font-bold text-slate-200 tracking-tight">{step.label}</p>
                            <p className="text-[10px] text-slate-500 font-medium">{step.desc}</p>
                        </div>

                        <div className="text-right">
                            <span className="text-base font-black text-white">{step.percent}</span>
                        </div>
                    </motion.div>
                ))}
            </div>

            <div className="mt-12 rounded-[1.5rem] bg-white/5 border border-white/5 p-5">
                <p className="text-[9px] font-bold text-indigo-400 uppercase tracking-[0.2em] leading-relaxed text-center">
                    Shield Active: Automated Debit Enabled
                </p>
            </div>
        </div>
    );
}

export default PaymentRoadmap;
