import { createContext, useContext, useState, useEffect } from "react";

const UserContext = createContext(null);

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";
const AI_BASE = import.meta.env.VITE_AI_URL || "http://127.0.0.1:5000";

export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [creditLimit, setCreditLimit] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [toast, setToast] = useState(null);

  // ────────────────────────────────────────────────────────────────────────
  // ── Silent re-auth helper ─────────────────────────────────────────────────
  // Re-requests a fresh JWT from the Flask AI service using only the email.
  // MUST be defined before the mount useEffect that calls it (const is not hoisted).
  const silentReauth = async (existingUser) => {
    try {
      const res = await fetch(`${AI_BASE}/refresh-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: existingUser.email }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && data.token) {
        const refreshed = { ...existingUser, token: data.token };
        setUser(refreshed);
        localStorage.setItem("smartpay_user", JSON.stringify(refreshed));
      }
    } catch {
      // Network offline — silently ignore
    }
  };

  // ── Mount: restore session from localStorage, then silently refresh the JWT
  //    if it is missing or was lost (e.g. page reloaded after a crash that
  //    stripped the token field from the stored user object).
  useEffect(() => {
    const savedUser = localStorage.getItem("smartpay_user");
    const savedLimit = localStorage.getItem("smartpay_credit_limit");
    const savedCart = localStorage.getItem("smartpay_cart");
    const savedWishlist = localStorage.getItem("smartpay_wishlist");

    let restoredUser = null;
    if (savedUser) {
      try { restoredUser = JSON.parse(savedUser); } catch { restoredUser = null; }
      if (restoredUser) setUser(restoredUser);
    }
    if (savedLimit) setCreditLimit(parseFloat(savedLimit));
    if (savedCart) { try { setCart(JSON.parse(savedCart)); } catch { } }
    if (savedWishlist) { try { setWishlist(JSON.parse(savedWishlist)); } catch { } }

    // ── Silent re-auth: if we have an email but no JWT, ask Flask for a
    //    fresh token using only the email (no password required).
    if (restoredUser?.email && !restoredUser?.token) {
      silentReauth(restoredUser);
    }
  }, []);


  useEffect(() => {
    localStorage.setItem("smartpay_cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem("smartpay_wishlist", JSON.stringify(wishlist));
  }, [wishlist]);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const addToCart = (product) => {
    const cartItem = { ...product, cartItemId: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}` };
    setCart(prev => [...prev, cartItem]);
    showToast(`${product.name} added to cart!`);
  };

  const removeFromCart = (cartItemId) => {
    const item = cart.find(p => p.cartItemId === cartItemId);
    setCart(prev => prev.filter(p => p.cartItemId !== cartItemId));
    if (item) showToast(`${item.name} removed from cart.`, "info");
  };

  const addToWishlist = (product) => {
    if (wishlist.find(p => p.id === product.id)) {
      showToast(`${product.name} is already in wishlist!`, "info");
      return;
    }
    setWishlist(prev => [...prev, product]);
    showToast(`${product.name} added to wishlist!`);
  };

  const removeFromWishlist = (index) => {
    const item = wishlist[index];
    setWishlist(prev => prev.filter((_, i) => i !== index));
    if (item) showToast(`${item.name} removed from wishlist.`, "info");
  };

  const moveToCart = (index) => {
    const item = wishlist[index];
    if (item) {
      const cartItem = { ...item, cartItemId: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}` };
      setCart(prev => [...prev, cartItem]);
      showToast(`${item.name} moved to cart!`);
      removeFromWishlist(index);
    }
  };

  const clearCart = () => {
    setCart([]);
    showToast("Cart cleared.", "info");
  };

  const login = async (email, password) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/login/`, {
        method: "POST",
        mode: "cors",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Login failed");
      }

      const data = await res.json();
      if (data.success && data.user) {
        // ── Merge JWT token into the user object so CheckoutPage
        //    can include it in Authorization headers automatically
        const userWithToken = {
          ...data.user,
          token: data.token || null,
        };
        setUser(userWithToken);
        setCreditLimit(userWithToken.credit_limit);
        localStorage.setItem("smartpay_user", JSON.stringify(userWithToken));
        localStorage.setItem("smartpay_credit_limit", userWithToken.credit_limit.toString());
        return { success: true };
      }
      throw new Error("Invalid response");
    } catch (error) {
      console.error("Login error:", error);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const signup = async (name, email, password) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/signup/`, {
        method: "POST",
        mode: "cors",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ name, email, password }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Signup failed");
      }

      const data = await res.json();
      if (data.success && data.user) {
        setUser(data.user);
        setCreditLimit(data.user.credit_limit);
        localStorage.setItem("smartpay_user", JSON.stringify(data.user));
        localStorage.setItem("smartpay_credit_limit", data.user.credit_limit.toString());
        return { success: true };
      }
      throw new Error("Invalid response");
    } catch (error) {
      console.error("Signup error:", error);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      // Clear session on backend
      await fetch(`${API_BASE}/logout/`, {
        method: "POST",
        mode: "cors",
      });
    } catch (err) {
      console.error("Logout backend error:", err);
    }
    setUser(null);
    setCreditLimit(null);
    localStorage.removeItem("smartpay_user");
    localStorage.removeItem("smartpay_credit_limit");
  };

  const fetchCreditLimit = async (email) => {
    try {
      const res = await fetch(`${AI_BASE}/get-credit-limit`, {
        method: "POST",
        mode: "cors",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ email }),
      });

      if (!res.ok) {
        throw new Error("Failed to fetch credit limit");
      }

      const data = await res.json();
      setCreditLimit(data.credit_limit);
      localStorage.setItem("smartpay_credit_limit", data.credit_limit.toString());
      return data;
    } catch (error) {
      console.error("Credit limit fetch error:", error);
      return null;
    }
  };

  const submitKyc = async (idNumber) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/submit-kyc/`, {
        method: "POST",
        mode: "cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: user?.id, id_number: idNumber }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "KYC submission failed");
      }

      const data = await res.json();
      const updatedUser = { ...user, kyc_status: data.kyc_status };
      setUser(updatedUser);
      localStorage.setItem("smartpay_user", JSON.stringify(updatedUser));
      return { success: true };
    } catch (error) {
      console.error("KYC error:", error);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const refreshProfile = async () => {
    try {
      const res = await fetch(`${API_BASE}/profile/`, {
        mode: "cors",
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        // ── CRITICAL: preserve the JWT token that was stored at login.
        //    The Django /profile/ endpoint returns user data but has no
        //    knowledge of the Flask JWT — without this merge the token is
        //    silently discarded and the next /score call gets a 401.
        setUser(prev => {
          const merged = { ...data, token: prev?.token ?? null };
          localStorage.setItem("smartpay_user", JSON.stringify(merged));
          return merged;
        });
      }
    } catch (error) {
      console.error("Profile refresh error:", error);
    }
  };


  return (
    <UserContext.Provider
      value={{
        user,
        creditLimit,
        loading,
        login,
        signup,
        logout,
        fetchCreditLimit,
        submitKyc,
        refreshProfile,
        cart,
        addToCart,
        removeFromCart,
        clearCart,
        wishlist,
        addToWishlist,
        removeFromWishlist,
        moveToCart,
        toast,
        showToast,
        isAuthenticated: !!user,
        canShop: !!user && creditLimit !== null,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("useUser must be used within UserProvider");
  }
  return context;
}

export const useAuth = useUser;
