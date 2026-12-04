"use client";

import { useEffect, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { clearRedirectMark, goToHub } from "@/lib/session-sync";

// 3D scene runs only in the browser.
const SchoolScene3D = dynamic(() => import("@/components/edu/SchoolScene3D"), {
  ssr: false,
  loading: () => <div className="login-scene-fallback" />,
});

function formatAuthError(code?: string): string {
  switch (code) {
    case "invalid-credential":
      return "Invalid email or password. Please check your credentials and try again.";
    case "invalid-email":
      return "Please enter a valid work email address.";
    case "user-disabled":
      return "This account has been disabled. Please contact your administrator.";
    default:
      return "Unable to sign in right now. Please check your email and password and try again.";
  }
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("reason") === "disabled") {
      setError("Account disabled. Contact your administrator.");
    }
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter both your work email and password.");
      return;
    }

    setSubmitting(true);
    try {
      clearRedirectMark();
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, password, rememberMe }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { code?: string };
        throw Object.assign(new Error("login failed"), { code: body.code });
      }
      goToHub();
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : undefined;
      setError(formatAuthError(code));
      setSubmitting(false);
    }
  }

  return (
    <main className="login-bg">
      {[
        { s: 340, x: "-6%", y: "-8%" },
        { s: 220, x: "82%", y: "6%" },
        { s: 420, x: "70%", y: "70%" },
        { s: 160, x: "8%", y: "78%" },
      ].map((b, i) => (
        <motion.span
          key={i}
          className="bubble"
          style={{ width: b.s, height: b.s, left: b.x, top: b.y }}
          animate={{ y: [0, -18, 0] }}
          transition={{ duration: 9 + i * 2, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}

      <motion.div
        className="login-card"
        initial={{ opacity: 0, y: 30, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
      >
        <div className="login-art">
          <div className="login-logo">
            <div className="brand-mark">
              <img
                src="/brand-favicon.png"
                alt="Northstar Education"
                width={32}
                height={32}
              />
            </div>
            <div>
              <b>NSE BUSINESS INTELLIGENCE</b>
              <span>Data Driven Decisions</span>
            </div>
          </div>
          <SchoolScene3D />
          <div className="login-foot">© 2026 NSE · Demo build · sample data</div>
        </div>

        <div className="login-form-side">
          <div className="login-theme-bar">
            <ThemeToggle showLogout={false} />
          </div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.25, duration: 0.55 }}
          >
            <h1>Welcome back</h1>
            <p className="sub">Sign in to see how your schools are doing today.</p>

            {error && (
              <div className="login-error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <form noValidate onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="email">Work email</label>
                <input
                  id="email"
                  className="input"
                  type="email"
                  placeholder="name@school.edu.pk"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="pw">Password</label>
                <div className="login-password-wrap">
                  <input
                    id="pw"
                    className="input login-password-input"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    className="login-password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    title={showPassword ? "Hide password" : "Show password"}
                    disabled={submitting}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
              <div className="login-row">
                <label className="login-remember">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={submitting}
                  />
                  Keep me signed in
                </label>
              </div>
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 size={18} className="nx-spin" /> Signing in...
                  </>
                ) : (
                  <>
                    <LogIn size={18} /> Sign in
                  </>
                )}
              </button>
            </form>

            <div className="login-note">
              <ShieldCheck size={14} style={{ flexShrink: 0 }} />
              <span>Demo build · sample data only · admin@demo.edu / Admin@123</span>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </main>
  );
}
