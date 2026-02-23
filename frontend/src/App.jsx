import { Link, Route, Routes, useNavigate } from "react-router-dom";
import { UserProvider, useUser } from "./context/UserContext";
import { AdminProvider, useAdmin } from "./context/AdminContext";
import HomePage from "./pages/HomePage";
import ShopPage from "./pages/ShopPage";
import CheckoutPage from "./pages/CheckoutPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import KycPage from "./pages/KycPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import AdminDashboard from "./pages/AdminDashboard";
import AIAssistant from "./components/AIAssistant";
import CartSidebar from "./components/CartSidebar";
import OfflineScreen from "./components/OfflineScreen";
import { useState } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// HEADER
// ─────────────────────────────────────────────────────────────────────────────
function Header({ onCartOpen }) {
  const { user, logout, canShop, cart } = useUser();
  const { isAdmin, adminLogout } = useAdmin();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-[100] border-b border-white/5 bg-[#0b0e14]/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">

        {/* Logo */}
        <Link to="/" className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-indigo-600 flex items-center justify-center">
            <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <span className="text-xl font-bold tracking-tight text-white">Smart Pay</span>
        </Link>

        {/* Nav */}
        <nav className="flex items-center gap-8 text-[10px] font-bold uppercase tracking-[0.2em]">
          <Link to="/" className="text-slate-400 transition-colors hover:text-white">Overview</Link>
          {canShop && (
            <Link to="/shop" className="text-slate-400 transition-colors hover:text-white">Terminal</Link>
          )}

          {/* Cart icon */}
          {user && (
            <button
              onClick={onCartOpen}
              className="relative flex items-center justify-center text-slate-400 transition-colors hover:text-white"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
              {cart.length > 0 && (
                <span className="absolute -right-2 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-[8px] font-bold text-white">
                  {cart.length}
                </span>
              )}
            </button>
          )}

          {/* Admin pill */}
          {isAdmin ? (
            <div className="flex items-center gap-4">
              <Link
                to="/admin"
                className="flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-indigo-300 transition-all hover:bg-indigo-500/20"
              >
                <div className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse" />
                Control Room
              </Link>
              <button onClick={adminLogout} className="text-slate-400 hover:text-red-400">
                Admin Exit
              </button>
            </div>
          ) : (
            <Link
              to="/admin/login"
              className="text-slate-600 hover:text-indigo-400 transition-colors"
              title="Admin Portal"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </Link>
          )}

          {/* User session */}
          {user ? (
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span className="text-emerald-400">{user.name.split(" ")[0]}</span>
              </div>
              <button onClick={logout} className="text-slate-400 hover:text-red-400">Exit</button>
            </div>
          ) : (
            <Link
              to="/login"
              className="rounded-full bg-indigo-600 px-6 py-2.5 text-white shadow-lg shadow-indigo-900/20 transition-all hover:scale-105"
            >
              Authorize
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// APP CONTENT
// ─────────────────────────────────────────────────────────────────────────────
function AppContent() {
  const [isCartOpen, setIsCartOpen] = useState(false);
  const { toast } = useUser();
  const { isAdmin } = useAdmin();

  return (
    <div className="min-h-screen text-slate-300">
      <Header onCartOpen={() => setIsCartOpen(true)} />
      <main className="mx-auto max-w-7xl px-6 py-10">
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/kyc" element={<KycPage />} />

          {/* Admin routes */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminDashboard />} />
        </Routes>
      </main>

      <AIAssistant />
      <CartSidebar isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-24 left-1/2 -translate-x-1/2 z-[200] animate-in slide-in-from-top-10 border border-white/10 bg-slate-900/90 backdrop-blur-xl px-8 py-4 rounded-full shadow-2xl flex items-center gap-4 ${toast.type === "success" ? "text-emerald-400" : "text-indigo-400"
          }`}>
          <div className={`h-2 w-2 rounded-full ${toast.type === "success" ? "bg-emerald-500" : "bg-indigo-500"} animate-pulse`} />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em]">{toast.message}</span>
        </div>
      )}

      <OfflineScreen />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ROOT
// ─────────────────────────────────────────────────────────────────────────────
function App() {
  return (
    <UserProvider>
      <AdminProvider>
        <AppContent />
      </AdminProvider>
    </UserProvider>
  );
}

export default App;
