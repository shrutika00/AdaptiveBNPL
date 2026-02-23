import { useUser } from "../context/UserContext";
import { useNavigate } from "react-router-dom";

function CartSidebar({ isOpen, onClose }) {
    const { cart, removeFromCart, wishlist, moveToCart, removeFromWishlist } = useUser();
    const navigate = useNavigate();

    const cartTotal = cart.reduce((acc, item) => acc + Number(item.price), 0);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[150] flex justify-end overflow-hidden">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />

            {/* Sidebar Content */}
            <div className="relative w-full max-w-md bg-slate-900 shadow-2xl animate-in slide-in-from-right duration-400 flex flex-col border-l border-white/5">
                <div className="flex items-center justify-between p-8 border-b border-white/5 bg-slate-800">
                    <h2 className="text-xl font-black text-white flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-white/5 flex items-center justify-center text-indigo-400">
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                            </svg>
                        </div>
                        Bag.
                    </h2>
                    <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
                        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-8 space-y-10 custom-scrollbar">
                    {/* Cart Section */}
                    <section className="space-y-6">
                        <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-cyan-400">Inventory Matrix ({cart.length})</h3>
                        <div className="space-y-4">
                            {cart.map((item, idx) => (
                                <div key={`${item.id}-${idx}`} className="flex gap-5 rounded-[2rem] bg-white/5 p-5 border border-white/5 shadow-sm">
                                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-slate-800">
                                        <img src={item.image_url} alt={item.name} className="h-full w-full object-cover grayscale-[30%] opacity-80" />
                                    </div>
                                    <div className="flex flex-1 flex-col justify-between py-1">
                                        <div>
                                            <div className="flex justify-between items-start">
                                                <p className="text-sm font-bold text-slate-100 line-clamp-1">{item.name}</p>
                                                <button
                                                    onClick={() => removeFromCart(item.cartItemId)}
                                                    className="text-slate-600 hover:text-red-400 transition-colors"
                                                >
                                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                    </svg>
                                                </button>
                                            </div>
                                            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mt-1">{item.category}</p>
                                        </div>
                                        <p className="text-[11px] font-black text-cyan-400">₹{Number(item.price).toLocaleString()}</p>
                                    </div>
                                </div>
                            ))}
                            {cart.length === 0 && (
                                <div className="py-12 text-center bg-white/5 rounded-[2rem] border border-dashed border-white/10">
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-600 italic">"Inventory Empty"</p>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Wishlist Section */}
                    {wishlist.length > 0 && (
                        <section className="space-y-6">
                            <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-500">Stored for Future Flow ({wishlist.length})</h3>
                            <div className="space-y-3">
                                {wishlist.map((item, idx) => (
                                    <div key={`${item.id}-${idx}`} className="flex gap-4 rounded-3xl bg-white/5 p-4 border border-white/5">
                                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-800 opacity-60">
                                            <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
                                        </div>
                                        <div className="flex flex-1 flex-col justify-between py-0.5">
                                            <div className="flex justify-between items-start">
                                                <p className="text-xs font-bold text-slate-300 line-clamp-1">{item.name}</p>
                                                <button
                                                    onClick={() => removeFromWishlist(idx)}
                                                    className="text-slate-600 hover:text-red-400 transition-colors"
                                                >
                                                    <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                    </svg>
                                                </button>
                                            </div>
                                            <div className="flex items-center justify-between mt-1">
                                                <p className="text-[10px] font-black text-slate-600">₹{Number(item.price).toLocaleString()}</p>
                                                <button
                                                    onClick={() => moveToCart(idx)}
                                                    className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-400 hover:text-white"
                                                >
                                                    Move to Bag
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}
                </div>

                <div className="p-8 bg-slate-800 border-t border-white/5 space-y-6">
                    <div className="flex items-center justify-between font-bold text-white">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Total Liability</span>
                        <span className="text-2xl font-black">₹{cartTotal.toLocaleString()}</span>
                    </div>
                    <button
                        onClick={() => {
                            onClose();
                            navigate("/checkout", { state: { cart } });
                        }}
                        disabled={cart.length === 0}
                        className="w-full rounded-full bg-indigo-600 py-5 text-[11px] font-bold uppercase tracking-widest text-white shadow-2xl transition-all hover:bg-indigo-500 active:scale-95"
                    >
                        Checkout Securely
                    </button>
                    <p className="text-[9px] text-center text-slate-600 font-bold uppercase tracking-[0.3em]">
                        Neural scoring initialized at next step
                    </p>
                </div>
            </div>
        </div>
    );
}

export default CartSidebar;
