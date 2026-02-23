import { useState, useEffect, useRef } from "react";
import { useUser } from "../context/UserContext";

const AI_BASE = import.meta.env.VITE_AI_URL || "http://127.0.0.1:5000";

function AIAssistant() {
    const { user, creditLimit, isAuthenticated } = useUser();
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        { role: "assistant", content: "Hello! I'm the Smart Pay Guide, your AI Financial Assistant. How can I facilitate your procurement today?" }
    ]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const scrollRef = useRef(null);
    const [attempts, setAttempts] = useState([]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const checkFraud = () => {
        const now = Date.now();
        const range = now - 60000;
        const recentAttempts = [...attempts, now].filter(t => t > range);
        setAttempts(recentAttempts);
        return recentAttempts.length >= 3;
    };

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim() || loading) return;

        const userMessage = input.trim();
        setInput("");
        setMessages(prev => [...prev, { role: "user", content: userMessage }]);
        setLoading(true);

        if (checkFraud() && (userMessage.toLowerCase().includes("buy") || userMessage.toLowerCase().includes("checkout"))) {
            setMessages(prev => [...prev, {
                role: "assistant",
                content: "🚨 Protocol Alert: Unusual activity detected. Please pause for a moment."
            }]);
            setLoading(false);
            return;
        }

        try {
            const res = await fetch(`${AI_BASE}/chat`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    message: userMessage,
                    user_id: user?.id,
                    user_context: {
                        name: user?.name,
                        credit_limit: creditLimit,
                        isAuthenticated: isAuthenticated
                    }
                }),
            });

            const data = await res.json();
            setMessages(prev => [...prev, { role: "assistant", content: data.response }]);
        } catch (err) {
            setMessages(prev => [...prev, { role: "assistant", content: "Sync interrupted. Please attempt communication again." }]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed bottom-8 right-8 z-[150]">
            {!isOpen && (
                <button
                    onClick={() => setIsOpen(true)}
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-600 text-white shadow-2xl transition-all hover:scale-110 active:scale-95"
                >
                    <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                </button>
            )}

            {isOpen && (
                <div className="flex h-[550px] w-[380px] flex-col overflow-hidden rounded-[2.5rem] bg-slate-900 border border-white/10 shadow-2xl transition-all animate-in fade-in slide-in-from-bottom-5">
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-white/5 bg-slate-800 px-8 py-5">
                        <div className="flex items-center gap-3">
                            <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                            <span className="text-xs font-black tracking-widest text-white uppercase">AI Guide</span>
                        </div>
                        <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-white transition-colors">
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>

                    {/* Messages */}
                    <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar bg-slate-900/50">
                        {messages.map((msg, i) => (
                            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                                <div className={`max-w-[85%] rounded-[1.8rem] px-5 py-3.5 text-xs shadow-sm ${msg.role === "user"
                                    ? "bg-indigo-600 text-white font-medium"
                                    : "bg-slate-800 text-slate-200 border border-white/5 font-medium italic"
                                    }`}>
                                    {msg.content}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Input */}
                    <form onSubmit={handleSend} className="p-6 border-t border-white/5 bg-slate-800/50">
                        <div className="relative">
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Inquire about Smart Pay..."
                                className="w-full rounded-2xl border border-white/5 bg-slate-900 px-5 py-4 pr-14 text-[11px] font-bold text-white placeholder:text-slate-600 focus:border-indigo-500/50 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
                            />
                            <button
                                type="submit"
                                className="absolute right-2.5 top-2.5 rounded-xl bg-indigo-600 p-2 text-white shadow-lg transition-all hover:bg-indigo-500 active:scale-90"
                            >
                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                </svg>
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

export default AIAssistant;
