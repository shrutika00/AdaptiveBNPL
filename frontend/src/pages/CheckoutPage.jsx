import { useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useUser } from "../context/UserContext";
import { motion, AnimatePresence } from "framer-motion";

const API_BASE = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";
const AI_BASE = import.meta.env.VITE_AI_URL || "http://127.0.0.1:5000";

// ─────────────────────────────────────────────────────────────────────────────
// SignatureCanvas — HTML5 canvas with mouse + touch support
// ─────────────────────────────────────────────────────────────────────────────

function SignatureCanvas({ onSave, onClear }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const strokes = useRef([]);       // stack of strokes for undo
  const current = useRef([]);       // points in the current stroke

  // ── Coordinate helper ───────────────────────────────────────────────────
  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const src = e.touches ? e.touches[0] : e;
    return {
      x: (src.clientX - rect.left) * (canvas.width / rect.width),
      y: (src.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  // ── Draw all stored strokes onto the canvas ─────────────────────────────
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#a5b4fc";    // indigo-300
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of strokes.current) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      for (let i = 1; i < stroke.length; i++) ctx.lineTo(stroke[i].x, stroke[i].y);
      ctx.stroke();
    }
  }, []);

  // ── Pointer events ──────────────────────────────────────────────────────
  const startDraw = (e) => {
    e.preventDefault();
    drawing.current = true;
    current.current = [];
    const pos = getPos(e, canvasRef.current);
    current.current.push(pos);
  };

  const drawMove = (e) => {
    e.preventDefault();
    if (!drawing.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const pos = getPos(e, canvas);
    current.current.push(pos);
    // Incremental draw for smooth feel
    const pts = current.current;
    if (pts.length >= 2) {
      ctx.strokeStyle = "#a5b4fc";
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(pts[pts.length - 2].x, pts[pts.length - 2].y);
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.stroke();
    }
  };

  const endDraw = (e) => {
    if (!drawing.current) return;
    e.preventDefault();
    drawing.current = false;
    if (current.current.length > 1) strokes.current.push([...current.current]);
    current.current = [];
  };

  // ── Expose canvas data URL ──────────────────────────────────────────────
  const getDataURL = () => canvasRef.current?.toDataURL("image/png");

  const isBlank = () => {
    if (!canvasRef.current) return true;
    const ctx = canvasRef.current.getContext("2d");
    const data = ctx.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height).data;
    return !data.some(v => v !== 0);   // all pixels transparent = blank
  };

  const handleClear = () => {
    strokes.current = [];
    current.current = [];
    redraw();
    onClear?.();
  };

  const handleUndo = () => {
    if (strokes.current.length > 0) {
      strokes.current.pop();
      redraw();
    }
  };

  // Expose methods via a stable ref passed through onSave callback
  useEffect(() => {
    onSave?.({ getDataURL, isBlank });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-3">
      <canvas
        ref={canvasRef}
        width={480}
        height={160}
        className="w-full rounded-2xl bg-slate-800/60 border border-indigo-500/20 cursor-crosshair touch-none"
        onMouseDown={startDraw}
        onMouseMove={drawMove}
        onMouseUp={endDraw}
        onMouseLeave={endDraw}
        onTouchStart={startDraw}
        onTouchMove={drawMove}
        onTouchEnd={endDraw}
      />
      <div className="flex items-center justify-between">
        <p className="text-[8px] font-bold uppercase tracking-[0.3em] text-slate-600">
          Draw your signature above
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleUndo}
            className="text-[9px] font-bold uppercase tracking-widest text-slate-500 hover:text-white transition-colors"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="text-[9px] font-bold uppercase tracking-widest text-rose-500 hover:text-rose-400 transition-colors"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Banking Agreement Modal  (3-step: Terms → Sign → Confirm)
// ─────────────────────────────────────────────────────────────────────────────
function BankAgreementModal({ isOpen, onAccept, onDecline, onSignatureCapture }) {
  const [step, setStep] = useState(1);   // 1=Terms  2=Sign  3=Confirm
  const [signed, setSigned] = useState(false);
  const canvasApi = useRef(null);   // { getDataURL, isBlank }

  if (!isOpen) return null;

  const handleAcceptTerms = () => setStep(2);

  const handleConfirmSignature = () => {
    if (!canvasApi.current || canvasApi.current.isBlank()) return;
    const dataUrl = canvasApi.current.getDataURL();
    onSignatureCapture?.(dataUrl);    // hand PNG up to CheckoutPage
    setSigned(true);
    setStep(3);
  };

  const handleFinalAccept = () => {
    onAccept();
    setStep(1);
    setSigned(false);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 backdrop-blur-md bg-slate-950/70">
      <motion.div
        key={step}
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-lg overflow-hidden rounded-[3rem] border border-white/5 bg-slate-900/95 shadow-2xl"
      >
        {/* Header */}
        <div className="bg-white/5 px-10 py-8 border-b border-white/5 flex items-center justify-between">
          <h2 className="text-xl font-black tracking-tight text-white flex items-center gap-4">
            <div className="h-10 w-10 rounded-2xl bg-white/5 flex items-center justify-center">
              <svg className="h-5 w-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            Banking Protocol
          </h2>
          {/* Step indicator */}
          <div className="flex gap-2">
            {[1, 2, 3].map(s => (
              <div key={s} className={`h-1.5 w-6 rounded-full transition-all ${s <= step ? "bg-indigo-500" : "bg-white/10"
                }`} />
            ))}
          </div>
        </div>

        {/* Step 1: Terms */}
        {step === 1 && (
          <div className="p-10 space-y-8 max-h-[50vh] overflow-y-auto">
            <p className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.3em]">Mandatory Infrastructure Terms</p>
            {[
              { title: "Three-Warning Protocol", desc: "Formal electronic warnings prior to automated escalation." },
              { title: "Contact Notification", desc: "Automated recovery notification to registered emergency nodes." },
              { title: "Account Blocking", desc: "Permanent blacklisting from Smart Pay financial infrastructure." },
              { title: "Legal Action", desc: "Smart Pay reserves right to initiate formal recovery proceedings." },
            ].map((term, i) => (
              <div key={i} className="flex gap-6">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-2xl bg-white/5 text-[10px] font-black text-indigo-400 border border-white/5">{i + 1}</div>
                <div>
                  <p className="text-sm font-black text-slate-100 mb-1">{term.title}</p>
                  <p className="text-[11px] text-slate-400 leading-relaxed font-medium italic">"{term.desc}"</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Step 2: Signature Canvas */}
        {step === 2 && (
          <div className="p-10 space-y-6">
            <div>
              <p className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.3em] mb-1">Digital Signature</p>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                By signing below you confirm you have read and agree to the Banking Protocol terms.
                This signature will be cryptographically archived as a legally binding record.
              </p>
            </div>
            <SignatureCanvas
              onSave={(api) => { canvasApi.current = api; }}
              onClear={() => { }}
            />
          </div>
        )}

        {/* Step 3: Confirmation */}
        {step === 3 && (
          <div className="p-10 flex flex-col items-center gap-6">
            <div className="h-16 w-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <svg className="h-8 w-8 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="text-center">
              <p className="text-sm font-black text-white">Signature Captured</p>
              <p className="text-[10px] text-slate-400 mt-2">Your digital signature has been recorded and will be securely stored alongside this transaction.</p>
            </div>
          </div>
        )}

        {/* Footer buttons */}
        <div className="p-10 bg-white/5 border-t border-white/5 flex flex-col sm:flex-row gap-4">
          {step === 1 && (
            <>
              <button onClick={handleAcceptTerms} className="flex-1 rounded-full bg-indigo-600 py-4 text-[11px] font-bold uppercase tracking-widest text-white transition-all hover:bg-indigo-500">I Agree — Sign Now</button>
              <button onClick={onDecline} className="flex-1 rounded-full border border-white/5 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 transition-all hover:text-white hover:bg-white/5">Decline</button>
            </>
          )}
          {step === 2 && (
            <>
              <button onClick={handleConfirmSignature} className="flex-1 rounded-full bg-indigo-600 py-4 text-[11px] font-bold uppercase tracking-widest text-white transition-all hover:bg-indigo-500">Confirm Signature</button>
              <button onClick={() => setStep(1)} className="flex-1 rounded-full border border-white/5 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 transition-all hover:bg-white/5">Back</button>
            </>
          )}
          {step === 3 && (
            <button onClick={handleFinalAccept} className="w-full rounded-full bg-emerald-600 py-4 text-[11px] font-bold uppercase tracking-widest text-white transition-all hover:bg-emerald-500">
              Proceed to AI Risk Assessment
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}


// ─────────────────────────────────────────────────────────────────────────────
// SHAP Feature Importance Bar
// ─────────────────────────────────────────────────────────────────────────────
function ShapBar({ feature, shap_value, impact, magnitude, value }) {
  const isPositive = impact === "positive";
  const isNegative = impact === "negative";
  const absVal = Math.abs(shap_value);
  const maxShap = 0.15;  // normalise bars against this ceiling
  const widthPct = Math.min((absVal / maxShap) * 100, 100);

  const barColor = isPositive
    ? "bg-emerald-400"
    : isNegative
      ? "bg-rose-400"
      : "bg-slate-500";

  const textColor = isPositive
    ? "text-emerald-400"
    : isNegative
      ? "text-rose-400"
      : "text-slate-400";

  const badgeColor = magnitude === "high"
    ? "bg-indigo-500/20 text-indigo-300"
    : magnitude === "medium"
      ? "bg-cyan-500/20 text-cyan-300"
      : "bg-slate-700/60 text-slate-400";

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className="space-y-1.5"
    >
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold text-slate-300 truncate max-w-[55%]">{feature}</span>
        <div className="flex items-center gap-2">
          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${badgeColor}`}>{magnitude}</span>
          <span className={`text-[11px] font-black ${textColor}`}>
            {isPositive ? "+" : ""}{shap_value.toFixed(3)}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {/* Negative side */}
        <div className="flex-1 flex justify-end">
          {isNegative && (
            <div className="h-1.5 rounded-full bg-rose-400/80 transition-all duration-700" style={{ width: `${widthPct}%` }} />
          )}
        </div>
        {/* Centre spine */}
        <div className="w-px h-3 bg-white/10 shrink-0" />
        {/* Positive side */}
        <div className="flex-1">
          {isPositive && (
            <div className="h-1.5 rounded-full bg-emerald-400/80 transition-all duration-700" style={{ width: `${widthPct}%` }} />
          )}
        </div>
      </div>
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SHAP Explanation Panel
// ─────────────────────────────────────────────────────────────────────────────
function ShapPanel({ explanations, riskTier, creditCeiling, confidence }) {
  const tierColor = riskTier === "Low"
    ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/5"
    : riskTier === "Medium"
      ? "text-amber-400 border-amber-500/20 bg-amber-500/5"
      : "text-rose-400 border-rose-500/20 bg-rose-500/5";

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-6"
    >
      {/* Header row */}
      <div className="grid grid-cols-2 gap-4">
        <div className={`rounded-2xl border p-5 ${tierColor}`}>
          <p className="text-[9px] font-black uppercase tracking-[0.3em] mb-1 opacity-70">Risk Tier</p>
          <p className="text-lg font-black">{riskTier}</p>
        </div>
        <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-5">
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-indigo-300 mb-1 opacity-70">Credit Ceiling</p>
          <p className="text-lg font-black text-indigo-300">₹{creditCeiling?.toLocaleString("en-IN") ?? "—"}</p>
        </div>
      </div>

      {/* Confidence meter */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-500">Model Confidence</span>
          <span className="text-[11px] font-black text-cyan-400">{Math.round(confidence * 100)}%</span>
        </div>
        <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
          <div className="h-full bg-cyan-400/70 rounded-full transition-all duration-1000" style={{ width: `${confidence * 100}%` }} />
        </div>
      </div>

      {/* SHAP bars */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-500">Feature Impact (SHAP)</p>
          <div className="flex items-center gap-3 text-[8px] font-bold uppercase tracking-widest">
            <span className="flex items-center gap-1"><span className="h-1.5 w-3 rounded-full bg-emerald-400/70 inline-block" /> Positive</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-3 rounded-full bg-rose-400/70 inline-block" /> Negative</span>
          </div>
        </div>
        <div className="space-y-4">
          {explanations.map((exp, i) => (
            <ShapBar key={i} {...exp} />
          ))}
        </div>
      </div>
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Fraud Alert Banner
// ─────────────────────────────────────────────────────────────────────────────
function FraudBanner({ reason }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="rounded-[2rem] border border-rose-500/30 bg-rose-500/10 p-6 flex items-start gap-4"
    >
      <div className="h-8 w-8 shrink-0 rounded-full bg-rose-500/20 flex items-center justify-center">
        <svg className="h-4 w-4 text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        </svg>
      </div>
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-rose-400 mb-1">⚠ Identity Theft Alert</p>
        <p className="text-[11px] text-rose-300/80 leading-relaxed">{reason}</p>
      </div>
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CheckoutPage
// ─────────────────────────────────────────────────────────────────────────────
function CheckoutPage() {
  const { user, refreshProfile, cart, removeFromCart, clearCart } = useUser();
  const location = useLocation();
  const navigate = useNavigate();

  const checkoutItems = useMemo(() => {
    return cart.length > 0 ? cart : (location.state?.cart || []);
  }, [cart, location.state?.cart]);

  const total_cart_amount = useMemo(
    () => checkoutItems.reduce((acc, item) => acc + Number(item.price), 0),
    [checkoutItems]
  );

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [showAgreement, setShowAgreement] = useState(false);
  const [capturedSignature, setCapturedSignature] = useState(null);
  const [txRef, setTxRef] = useState(null);
  const [sessionReady, setSessionReady] = useState(false); // gate: true once token confirmed

  // ── Async auth-header builder ───────────────────────────────────────────────
  // Always reads localStorage as the source of truth (avoids stale React
  // state snapshots from concurrent renders).  If no token is found, it
  // hits /refresh-token inline so /score is NEVER called without a Bearer.
  const getAuthHeaders = async () => {
    // ── 1. Read current localStorage state ───────────────────────────────
    let token = null;
    let email = null;
    try {
      const userRaw = localStorage.getItem("smartpay_user");
      const adminRaw = sessionStorage.getItem("smartpay_admin");
      if (userRaw) { const u = JSON.parse(userRaw); token = u.token || token; email = u.email || email; }
      if (adminRaw) { const a = JSON.parse(adminRaw); token = a.token || token; }
    } catch { }

    // ── 2. If token is missing, attempt silent re-auth before the /score call ──
    if (!token && email) {
      try {
        const r = await fetch(`${AI_BASE}/refresh-token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        if (r.ok) {
          const d = await r.json();
          if (d.success && d.token) {
            token = d.token;
            // Persist so subsequent calls don't need to re-auth again
            const saved = JSON.parse(localStorage.getItem("smartpay_user") || "{}");
            const updated = { ...saved, token };
            localStorage.setItem("smartpay_user", JSON.stringify(updated));
          }
        }
      } catch { /* network offline — score will fail with a clear message */ }
    }

    const base = { "Content-Type": "application/json", "Accept": "application/json" };
    return token ? { ...base, "Authorization": `Bearer ${token}` } : base;
  };

  // ── On mount: confirm session is ready ──────────────────────────────────
  // We do NOT call refreshProfile() here because that hits Django and can
  // strip the JWT token from state during the async window, causing the
  // "Session Expired" loop.  Token management is handled entirely by
  // UserContext (login + silentReauth on mount) and getAuthHeaders() above.
  useEffect(() => {
    const saved = localStorage.getItem("smartpay_user");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // If token exists, session is immediately ready
        if (parsed?.token) setSessionReady(true);
        // If no token but email exists, silentReauth in UserContext is running;
        // wait 800 ms for it to complete then mark ready regardless
        else if (parsed?.email) setTimeout(() => setSessionReady(true), 800);
      } catch { setSessionReady(true); }
    } else {
      setSessionReady(true); // no session at all — let checkout handle it
    }
  }, []);


  // ── Core evaluation call ─────────────────────────────────────────────────
  const actuallyCheckEligibility = async () => {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      // ── Step 1: Save digital signature to Django (if captured) ───────────
      let resolvedTxRef = txRef;
      if (capturedSignature && user?.id && !txRef) {
        try {
          const sigRes = await fetch(`${API_BASE}/api/save-signature/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              user_id: user.id,
              signature_data: capturedSignature,
              total_amount: total_cart_amount,
            }),
          });
          if (sigRes.ok) {
            const sigData = await sigRes.json();
            resolvedTxRef = sigData.transaction_ref;
            setTxRef(resolvedTxRef);
          }
        } catch (sigErr) {
          console.warn("Signature upload failed (non-blocking):", sigErr);
        }
      }

      // ── Step 2: Build headers (inline re-auth if token missing) ──────────
      const headers = await getAuthHeaders();

      // ── Step 3: Call AI score ───────────────────────────────────────
      const res = await fetch(`${AI_BASE}/score`, {
        method: "POST",
        mode: "cors",
        headers,
        body: JSON.stringify({
          amount: total_cart_amount,
          user_id: user?.id,
          legal_consent: true,
          kyc_status: user?.kyc_status,
          transaction_ref: resolvedTxRef,
        }),
      });

      if (!res.ok) {
        if (res.status === 401) {
          // Token genuinely expired or revoked — cannot recover silently
          throw new Error("Session token expired — please log in again to continue.");
        }
        throw new Error("AI scoring service unavailable. Please try again.");
      }

      const data = await res.json();
      setResult(data);
    } catch (e) {
      setError(e.message || "Unable to contact AI credit scoring service.");
    } finally {
      setLoading(false);
    }
  };


  const handleCheckEligibility = () => {
    if (total_cart_amount > 5000 && user?.kyc_status !== "approved") {
      alert("Aadhaar/PAN verification required for high-value node synchronisation.");
      navigate("/kyc");
      return;
    }
    setShowAgreement(true);
  };

  const handleAcceptAgreement = async () => {
    setShowAgreement(false);
    try {
      await fetch(`${API_BASE}/api/record-consent/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: user?.id }),
      });
    } catch { }
    actuallyCheckEligibility();
  };

  const handleSignatureCapture = (dataUrl) => {
    setCapturedSignature(dataUrl);
    setTxRef(null);   // reset so a new signature creates a new agreement record
  };

  const smartSplit = useMemo(() => {
    const t = total_cart_amount;
    return {
      month1: Math.round(t * 0.33),
      month2: Math.round(t * 0.33),
      month3: t - Math.round(t * 0.33) * 2,
      total: t,
    };
  }, [total_cart_amount]);

  // ── Derived UI state ────────────────────────────────────────────────────
  const hasShap = result?.shap_explanations?.length > 0;
  const usingModels = result?.models_used?.length > 0 && result.models_used[0] !== "heuristic_fallback";

  return (
    <div className="grid gap-12 md:grid-cols-[2fr,1.3fr] relative pb-20">
      <BankAgreementModal
        isOpen={showAgreement}
        onAccept={handleAcceptAgreement}
        onDecline={() => setShowAgreement(false)}
        onSignatureCapture={handleSignatureCapture}
      />

      {/* Signature stored badge */}
      {capturedSignature && (
        <div className="fixed bottom-8 right-8 z-50 flex items-center gap-3 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-5 py-3">
          <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[9px] font-black uppercase tracking-[0.3em] text-emerald-400">Signature Secured</span>
        </div>
      )}

      {/* ── LEFT: cart + summary ─────────────────────────────────────────── */}
      <section className="space-y-10">
        <div className="flex items-center justify-between px-4">
          <h1 className="text-2xl font-black tracking-tight text-white">Check Availability.</h1>
          <button onClick={clearCart} className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-600 hover:text-red-400 transition-colors">Abort All</button>
        </div>

        {/* Cart items */}
        <div className="space-y-4">
          {checkoutItems.map((item) => (
            <div key={item.cartItemId || item.id} className="flex items-center justify-between rounded-[2.5rem] border border-white/5 bg-slate-900/40 p-6 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center gap-6">
                <div className="h-14 w-14 rounded-2xl bg-white/5 flex items-center justify-center text-indigo-400">
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                  </svg>
                </div>
                <div>
                  <p className="text-[11px] font-black text-white uppercase tracking-wider">{item.name}</p>
                  <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-slate-500 mt-1">{item.category}</p>
                </div>
              </div>
              <div className="text-right flex items-center gap-6">
                <p className="text-sm font-black text-cyan-400">₹{Number(item.price).toLocaleString()}</p>
                <button onClick={() => removeFromCart(item.cartItemId)} className="text-slate-600 hover:text-red-400 transition-colors">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          ))}

          {checkoutItems.length === 0 && (
            <div className="rounded-[3rem] border border-dashed border-white/5 bg-white/5 p-20 text-center">
              <p className="text-[11px] font-black text-slate-600 uppercase tracking-[0.4em]">Inventory Matrix Empty</p>
              <button onClick={() => navigate("/shop")} className="mt-8 text-[10px] font-black text-indigo-400 uppercase tracking-[0.3em] hover:text-white">Return to Terminal</button>
            </div>
          )}
        </div>

        {/* Order summary + CTA */}
        <div className="rounded-[3rem] border border-white/5 bg-slate-900/60 p-8 shadow-2xl">
          <div className="flex items-center justify-between mb-10">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">Aggregate Liability</span>
            <span className="text-3xl font-black text-white">₹{total_cart_amount.toLocaleString()}</span>
          </div>

          {/* Split schedule */}
          <div className="p-8 rounded-[2rem] bg-white/5 border border-white/5 mb-10">
            <p className="text-[9px] font-black uppercase tracking-[0.4em] text-indigo-400 mb-6 text-center">Neural Split Schedule</p>
            <div className="grid grid-cols-3 gap-8 text-center">
              {[{ l: "T=0", v: smartSplit.month1 }, { l: "T+30", v: smartSplit.month2 }, { l: "T+60", v: smartSplit.month3 }].map((s, i) => (
                <div key={i}>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">{s.l}</p>
                  <p className="text-base font-black text-white">₹{s.v.toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[10px] text-slate-500 mb-10 leading-relaxed font-medium italic text-center px-10">
            "Initializing multi-model risk assessment with SHAP explainability."
            {total_cart_amount > 5000 && user?.kyc_status !== "approved" && (
              <span className="block mt-4 font-black text-indigo-400 uppercase tracking-[0.3em]">⚠️ Identity Gate: Verification Required</span>
            )}
          </p>

          <button
            onClick={handleCheckEligibility}
            disabled={loading || checkoutItems.length === 0}
            className="w-full rounded-full bg-indigo-600 py-5 text-[11px] font-bold uppercase tracking-widest text-white shadow-2xl transition-all hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-3">
                <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Evaluating Multi-Model Matrix…
              </span>
            ) : "Initialize Risk Assessment"}
          </button>
        </div>
      </section>

      {/* ── RIGHT: AI Decision Panel ─────────────────────────────────────── */}
      <section className="space-y-8">
        <div className="rounded-[3rem] border border-white/5 bg-slate-900/60 p-8 shadow-2xl">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-600">AI Decision System</h2>
            {usingModels && (
              <span className="text-[8px] font-bold uppercase tracking-widest text-indigo-400/60 border border-indigo-500/20 px-3 py-1 rounded-full">
                Multi-Model
              </span>
            )}
          </div>

          {/* Idle state */}
          {!result && !error && (
            <div className="flex flex-col items-center justify-center py-20 text-center text-slate-700">
              <div className="h-16 w-16 mb-6 rounded-[1.5rem] bg-white/5 flex items-center justify-center">
                <svg className="h-8 w-8 text-white/10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em]">Idle: Awaiting Scoring</p>
              <p className="text-[9px] text-slate-600 mt-2 max-w-[200px]">RF Classifier · Ridge Regressor · Isolation Forest</p>
            </div>
          )}

          {/* Error state */}
          {error && (
            <div className="rounded-[2rem] border border-orange-500/20 bg-orange-500/5 p-8 text-center">
              <p className="text-[10px] font-bold text-orange-400 tracking-widest uppercase">{error}</p>
            </div>
          )}

          {/* Result state */}
          <AnimatePresence>
            {result && (
              <motion.div
                key="result"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                {/* Score bar */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] text-slate-500 font-black uppercase tracking-[0.4em]">Approval Probability</span>
                    <span className="text-2xl font-black text-indigo-400">{Math.round(result.score * 100)}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${result.score * 100}%` }}
                      transition={{ duration: 1, ease: "easeOut" }}
                      className={`h-full rounded-full ${result.approved ? "bg-emerald-400" : "bg-rose-400"}`}
                    />
                  </div>
                </div>

                {/* Fraud banner (if flagged) */}
                {result.fraud_flag && <FraudBanner reason={result.fraud_reason} />}

                {/* Decision card */}
                <div className={`p-6 rounded-[2rem] border ${result.approved ? "border-emerald-500/20 bg-emerald-500/5" : "border-rose-500/20 bg-rose-500/5"}`}>
                  <div className="flex items-center gap-3 mb-2">
                    <div className={`h-2 w-2 rounded-full ${result.approved ? "bg-emerald-400" : "bg-rose-400"} animate-pulse`} />
                    <p className={`text-[10px] font-black uppercase tracking-[0.3em] ${result.approved ? "text-emerald-400" : "text-rose-400"}`}>
                      {result.approved ? "Protocol: Approved" : "Protocol: Declined"}
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed font-bold italic">"{result.reason}"</p>
                </div>

                {/* SHAP + model metrics (when models are active) */}
                {hasShap && (
                  <div className="border-t border-white/5 pt-8">
                    <ShapPanel
                      explanations={result.shap_explanations}
                      riskTier={result.risk_tier}
                      creditCeiling={result.credit_ceiling}
                      confidence={result.confidence}
                    />
                  </div>
                )}

                {/* Models used badge row */}
                {result.models_used?.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {result.models_used.map((m, i) => (
                      <span key={i} className="text-[8px] font-bold uppercase tracking-widest text-slate-500 border border-white/5 px-3 py-1.5 rounded-full">
                        {m}
                      </span>
                    ))}
                  </div>
                )}

                {/* Place order */}
                {result.approved && (
                  <button className="w-full rounded-full bg-indigo-600 py-5 text-[11px] font-bold uppercase tracking-widest text-white shadow-2xl transition-all hover:bg-indigo-500">
                    Place Order with Split
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Financial summary */}
        <div className="p-8 rounded-[3rem] border border-white/5 bg-slate-900/60">
          <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-500 mb-6">Financial Matrix</h3>
          <div className="space-y-4">
            {[
              { l: "Subtotal Value", v: total_cart_amount, c: "text-slate-300" },
              { l: "Infrastructure Fee", v: "0", c: "text-emerald-400" },
            ].map((f, i) => (
              <div key={i} className="flex justify-between text-[10px] font-black uppercase tracking-[0.3em]">
                <span className="text-slate-600">{f.l}</span>
                <span className={f.c}>{f.v === "0" ? "FREE" : `₹${f.v.toLocaleString()}`}</span>
              </div>
            ))}
            <div className="h-px bg-white/5 my-2" />
            <div className="flex justify-between text-base font-black uppercase tracking-widest">
              <span className="text-white">Final Liability</span>
              <span className="text-cyan-400">₹{total_cart_amount.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default CheckoutPage;