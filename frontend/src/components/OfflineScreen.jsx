import { useState, useEffect } from "react";
import offlineImage from '../assets/images.jpg';

function OfflineScreen() {
    const [isOffline, setIsOffline] = useState(!navigator.onLine);

    useEffect(() => {
        const handleOnline = () => setIsOffline(false);
        const handleOffline = () => setIsOffline(true);

        window.addEventListener("online", handleOnline);
        window.addEventListener("offline", handleOffline);

        return () => {
            window.removeEventListener("online", handleOnline);
            window.removeEventListener("offline", handleOffline);
        };
    }, []);

    if (!isOffline) return null;

    return (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-[#0b0e14] p-6 text-center animate-in fade-in zoom-in duration-500">
            <div className="max-w-2xl space-y-12">
                {/* Large Local Meme Image Container */}
                <div className="relative mx-auto w-80 md:w-96 overflow-hidden rounded-[3rem] border border-indigo-500/20 shadow-2xl bg-slate-900/40">
                    <img
                        src={offlineImage}
                        alt="Security Node Offline"
                        className="h-full w-full object-cover aspect-square"
                    />
                </div>

                <div className="space-y-4">
                    <h2 className="text-3xl font-black tracking-tight text-white uppercase tracking-wider">Connectivity Deficit</h2>
                    <p className="text-[11px] font-bold text-slate-500 leading-relaxed uppercase tracking-[0.4em] max-w-sm mx-auto italic">
                        "Security protocol requires an active connection for real-time risk evaluation."
                    </p>
                </div>

                <button
                    onClick={() => window.location.reload()}
                    className="group relative rounded-full bg-indigo-600 px-12 py-5 text-[11px] font-black uppercase tracking-[0.3em] text-white shadow-2xl transition-all hover:bg-indigo-500 active:scale-95"
                >
                    <span className="relative z-10">RETRY SECURE CONNECTION</span>
                    <div className="absolute inset-0 rounded-full bg-indigo-400 opacity-0 blur-xl transition-all group-hover:opacity-20" />
                </button>
            </div>
        </div>
    );
}

export default OfflineScreen;
