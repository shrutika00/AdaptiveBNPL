function Marquee() {
    const phrases = [
        "BUY NOW. PAY LATER.",
        "STRESS-FREE SPLITS. ✨",
        "AI-DRIVEN SECURITY.",
        "0% INTEREST FEES.",
        "SECURE INFRASTRUCTURE.",
        "INSTANT DETERMINATION."
    ];

    return (
        <div className="relative flex overflow-x-hidden border-y border-white/5 bg-white/5 backdrop-blur-sm py-4">
            <div className="animate-marquee whitespace-nowrap flex items-center">
                {phrases.map((phrase, i) => (
                    <span key={i} className="mx-12 text-[9px] font-black uppercase tracking-[0.4em] text-cyan-400/40">
                        {phrase}
                    </span>
                ))}
            </div>

            <div className="absolute top-0 animate-marquee2 whitespace-nowrap flex items-center h-full">
                {phrases.map((phrase, i) => (
                    <span key={i} className="mx-12 text-[9px] font-black uppercase tracking-[0.4em] text-cyan-400/40">
                        {phrase}
                    </span>
                ))}
            </div>
        </div>
    );
}

export default Marquee;
