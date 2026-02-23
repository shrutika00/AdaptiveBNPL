import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Radar, RadarChart, PolarGrid, PolarAngleAxis } from "recharts";
import { useUser } from "../context/UserContext";

function SpendingInsights() {
    const { creditLimit, cart, user } = useUser();

    const totalCart = cart.reduce((acc, item) => acc + Number(item.price), 0);
    const remaining = Math.max(0, (creditLimit || 75000) - totalCart);

    const pieData = [
        { name: "Used", value: totalCart },
        { name: "Available", value: remaining },
    ];

    const radarData = [
        { subject: 'Reliability', A: 95, fullMark: 100 },
        { subject: 'Verification', A: user?.kyc_status === 'approved' ? 100 : 40, fullMark: 100 },
        { subject: 'History', A: 75, fullMark: 100 },
        { subject: 'Stability', A: 85, fullMark: 100 },
        { subject: 'Risk Profile', A: 90, fullMark: 100 },
    ];

    const COLORS = ["#6366f1", "#1e293b"];

    return (
        <div className="space-y-8">
            <div className="grid gap-8 md:grid-cols-2">
                {/* Pie Chart: Credit Usage */}
                <div className="pinterest-glass rounded-[3rem] p-10">
                    <div className="mb-8 flex items-center justify-between">
                        <div>
                            <h3 className="text-xl font-black text-white tracking-tight">Credit Exposure</h3>
                            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-500">Live Infrastructure Analytics</p>
                        </div>
                        <div className="h-10 w-10 rounded-2xl bg-white/5 flex items-center justify-center text-indigo-400">
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                            </svg>
                        </div>
                    </div>

                    <div className="h-56">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={70}
                                    outerRadius={95}
                                    paddingAngle={8}
                                    dataKey="value"
                                    stroke="none"
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: '#0f172a',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        borderRadius: '1.5rem',
                                        fontSize: '11px',
                                        fontWeight: 'bold',
                                        boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
                                    }}
                                    itemStyle={{ color: '#fff' }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>

                    <div className="mt-8 flex justify-between items-end">
                        <div className="space-y-1">
                            <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Available Limit</p>
                            <p className="text-xl font-black text-white">₹{remaining.toLocaleString()}</p>
                        </div>
                        <div className="text-right space-y-1">
                            <p className="text-[9px] font-bold uppercase tracking-widest text-indigo-400">Utilization</p>
                            <p className="text-xl font-black text-cyan-400">{Math.round((totalCart / (creditLimit || 75000)) * 100)}%</p>
                        </div>
                    </div>
                </div>

                {/* Radar Chart: Credit Health */}
                <div className="pinterest-glass rounded-[3rem] p-10">
                    <div className="mb-8 flex items-center justify-between">
                        <div>
                            <h3 className="text-xl font-black text-white tracking-tight">Credit Health</h3>
                            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-500">Multidimensional Risk</p>
                        </div>
                        <div className="h-10 w-10 rounded-2xl bg-white/5 flex items-center justify-center text-indigo-400">
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04M12 2.944a11.955 11.955 0 01-8.618 3.04M12 2.944V21m0-18.056c4.346 0 8.163 2.31 10.25 5.768M12 2.944c-4.346 0-8.163 2.31-10.25 5.768M2.922 7.016A11.955 11.955 0 0012 21.056a11.955 11.955 0 009.078-14.04M12 2.944V21" />
                            </svg>
                        </div>
                    </div>

                    <div className="h-56">
                        <ResponsiveContainer width="100%" height="100%">
                            <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                                <PolarGrid stroke="rgba(255, 255, 255, 0.05)" />
                                <PolarAngleAxis dataKey="subject" tick={{ fill: 'rgba(255, 255, 255, 0.4)', fontSize: 9, fontWeight: 'bold' }} />
                                <Radar
                                    name="User Profile"
                                    dataKey="A"
                                    stroke="#818cf8"
                                    fill="#818cf8"
                                    fillOpacity={0.15}
                                />
                            </RadarChart>
                        </ResponsiveContainer>
                    </div>

                    <div className="mt-8 flex items-center justify-center gap-3 text-[10px] font-bold text-cyan-400/60 uppercase tracking-[0.3em]">
                        <div className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                        Infrastructure Secure
                    </div>
                </div>
            </div>
        </div>
    );
}

export default SpendingInsights;
