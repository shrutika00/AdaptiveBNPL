import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUser } from "../context/UserContext";
import Masonry from "react-masonry-css";
import { motion, AnimatePresence } from "framer-motion";

const API_BASE = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

function ShopPage() {
  const { isAuthenticated, canShop, cart, addToCart, addToWishlist } = useUser();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const navigate = useNavigate();

  const breakpointColumnsObj = {
    default: 4,
    1200: 3,
    800: 2,
    500: 1
  };

  useEffect(() => {
    if (!isAuthenticated || !canShop) {
      navigate("/");
      return;
    }

    const load = async () => {
      try {
        const url =
          search.trim().length > 0
            ? `${API_BASE}/api/products/?q=${encodeURIComponent(search.trim())}`
            : `${API_BASE}/api/products/`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Infrastructure sync failure");
        const data = await res.json();
        setProducts(data.products || []);
        setError("");
      } catch (e) {
        setError("Network error: Unable to load asset database.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [search, isAuthenticated, canShop, navigate]);

  const handleOneTapBuy = (product) => {
    const exists = cart.find(p => p.id === product.id);
    if (!exists) {
      addToCart(product);
    }
    const updatedCart = exists ? cart : [...cart, { ...product, cartItemId: `${Date.now()}` }];
    navigate(`/checkout`, { state: { cart: updatedCart } });
  };

  return (
    <div className="space-y-12 pb-32">
      <header className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1 text-center md:text-left">
          <h1 className="text-3xl font-black tracking-tight text-white uppercase tracking-wider">Shopping Terminal</h1>
          <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-slate-500">Asset Procurement Infrastructure</p>
        </div>

        {/* Minimal Dark Search Bar */}
        <div className="w-full max-w-sm mx-auto md:mx-0">
          <div className="flex items-center gap-4 rounded-full border border-white/10 bg-slate-900/60 px-6 py-4 shadow-2xl transition-all focus-within:bg-slate-900 focus-within:border-indigo-500/50">
            <svg className="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Query database..."
              className="flex-1 bg-transparent text-[11px] font-bold uppercase tracking-widest text-white placeholder:text-slate-600 focus:outline-none"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </header>

      {loading && (
        <div className="flex flex-col items-center justify-center py-32 space-y-6">
          <div className="h-10 w-10 border-[3px] border-white/5 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-slate-500 animate-pulse">Syncing Matrix...</p>
        </div>
      )}

      {error && (
        <div className="rounded-[2.5rem] bg-orange-500/10 p-10 text-center border border-orange-500/20 shadow-2xl">
          <p className="text-[11px] font-bold text-orange-400 tracking-[0.3em] uppercase">{error}</p>
        </div>
      )}

      <AnimatePresence mode="popLayout">
        <Masonry
          breakpointCols={breakpointColumnsObj}
          className="masonry-grid"
          columnClassName="masonry-grid_column"
        >
          {products.map((product, idx) => (
            <motion.article
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: idx * 0.05 }}
              key={product.id}
              className="group relative flex flex-col overflow-hidden rounded-[2.5rem] border border-white/5 bg-slate-900/40 p-5 transition-all hover:bg-slate-900/60 shadow-2xl hover:border-white/10"
            >
              <div className="relative mb-5 overflow-hidden rounded-[1.8rem] bg-slate-800 aspect-[4/5]">
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="h-full w-full object-cover grayscale-[30%] opacity-80 transition-all duration-700 group-hover:grayscale-0 group-hover:opacity-100 group-hover:scale-110"
                  />
                ) : (
                  <div className="h-full w-full bg-slate-800 flex items-center justify-center">
                    <svg className="h-8 w-8 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                )}

                <button
                  onClick={() => addToWishlist(product)}
                  className="absolute right-4 top-4 rounded-full bg-slate-900/40 p-2.5 text-slate-400 backdrop-blur-md transition-all hover:text-rose-400 hover:scale-110 shadow-lg"
                >
                  <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd" />
                  </svg>
                </button>

                <button
                  onClick={() => addToCart(product)}
                  className="absolute bottom-4 right-4 rounded-full bg-indigo-600 p-3 text-white shadow-2xl opacity-0 translate-y-4 transition-all duration-500 group-hover:opacity-100 group-hover:translate-y-0 hover:bg-indigo-500 hover:scale-110"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>

              <div className="space-y-4 px-1">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-bold uppercase tracking-[0.2em] text-slate-500">{product.category}</span>
                  <span className="text-[11px] font-black text-cyan-400">₹{product.price.toLocaleString()}</span>
                </div>
                <h3 className="text-sm font-bold tracking-tight text-white/90 line-clamp-1">{product.name}</h3>

                <button
                  onClick={() => handleOneTapBuy(product)}
                  className="w-full rounded-2xl bg-white/5 border border-white/10 py-3.5 text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400 transition-all hover:bg-white/10 hover:text-white"
                >
                  Execute 1-Tap
                </button>
              </div>
            </motion.article>
          ))}
        </Masonry>
      </AnimatePresence>

      {cart.length > 0 && (
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[100]"
        >
          <button
            onClick={() => navigate("/checkout", { state: { cart } })}
            className="flex items-center gap-4 rounded-full bg-indigo-600 px-10 py-5 text-[10px] font-bold uppercase tracking-[0.3em] text-white shadow-2xl shadow-indigo-900/40 transition-all hover:scale-105 hover:bg-indigo-500"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[9px]">{cart.length}</span>
            Checkout Finalize
          </button>
        </motion.div>
      )}
    </div>
  );
}

export default ShopPage;
