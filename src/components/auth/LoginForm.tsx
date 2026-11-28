"use client";

import React, { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, ShieldCheck, UserPlus } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submitAuth(
    targetEmail: string,
    targetPassword: string,
    isRegister = false
  ) {
    setError(null);
    setLoading(true);
    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { email: targetEmail, password: targetPassword, fullName, companyName }
        : { email: targetEmail, password: targetPassword };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed");
        setLoading(false);
        return;
      }

      const dest =
        nextPath || (data.user?.role === "admin" ? "/admin" : "/dashboard");
      router.push(dest);
      router.refresh();
    } catch {
      setError("Network error during authentication");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="grid gap-8 md:grid-cols-12">
        {/* Auth Card */}
        <div className="rounded-sm border border-hairline bg-surface p-6 sm:p-8 md:col-span-7">
          <div className="flex gap-2 border-b border-hairline pb-4">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-sm px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider transition ${
                mode === "login"
                  ? "bg-ink text-paper"
                  : "bg-paper text-slate-text hover:text-ink"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-sm px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider transition ${
                mode === "register"
                  ? "bg-ink text-paper"
                  : "bg-paper text-slate-text hover:text-ink"
              }`}
            >
              Create Customer Account
            </button>
          </div>

          <h1 className="mt-5 font-display text-2xl font-bold text-ink">
            {mode === "login"
              ? "Access your print portal"
              : "Register a customer account"}
          </h1>
          <p className="mt-1 text-xs text-slate-text">
            {mode === "login"
              ? "Review proofs, manage orders, and download VAT receipts."
              : "Save designs, track press jobs, and reorder in one click."}
          </p>

          {error && (
            <div className="mt-4 rounded-sm border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitAuth(email, password, mode === "register");
            }}
            className="mt-5 space-y-4"
          >
            {mode === "register" && (
              <>
                <div>
                  <label className="block font-mono text-[11px] font-bold uppercase text-slate-text">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jordan Vance"
                    className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] font-bold uppercase text-slate-text">
                    Company / Club (Optional)
                  </label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Summit Trail Events"
                    className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block font-mono text-[11px] font-bold uppercase text-slate-text">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.co.uk"
                className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] font-bold uppercase text-slate-text">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent px-4 py-3 text-sm font-bold text-white transition hover:bg-accent-hover disabled:opacity-60"
            >
              {mode === "register" ? (
                <UserPlus className="h-4 w-4" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              {loading
                ? "Authenticating..."
                : mode === "login"
                  ? "Sign In to Platform"
                  : "Create Account & Continue"}
            </button>
          </form>
        </div>

        {/* Evaluator Test Credentials Panel (§15) */}
        <div className="space-y-4 rounded-sm border border-ink bg-ink p-6 text-paper md:col-span-5">
          <div className="flex items-center gap-2 border-b border-paper/15 pb-3">
            <ShieldCheck className="h-4 w-4 text-copper" />
            <span className="font-mono text-xs font-bold uppercase tracking-widest text-copper">
              Evaluator Test Credentials
            </span>
          </div>
          <p className="text-xs leading-relaxed text-paper/80">
            Three strict roles share one backend. Use these verified test accounts
            to inspect the Customer Dashboard and Admin Production Console:
          </p>

          <div className="rounded-sm border border-paper/15 bg-paper/5 p-3.5 text-xs">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Customer Account
            </span>
            <p className="mt-1 font-mono text-[11px] text-white">
              alex.rider@trailworks.co.uk
            </p>
            <p className="font-mono text-[11px] text-paper/70">
              Pass: PrintHero2026!
            </p>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setEmail("alex.rider@trailworks.co.uk");
                setPassword("PrintHero2026!");
                submitAuth("alex.rider@trailworks.co.uk", "PrintHero2026!", false);
              }}
              className="mt-2.5 w-full rounded-xs bg-accent px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:bg-accent-hover"
            >
              One-Click Login as Customer
            </button>
          </div>

          <div className="rounded-sm border border-paper/15 bg-paper/5 p-3.5 text-xs">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-copper">
              Administrator / Production Staff
            </span>
            <p className="mt-1 font-mono text-[11px] text-white">
              production@digitalheroes.co.in
            </p>
            <p className="font-mono text-[11px] text-paper/70">
              Pass: AdminPress2026!
            </p>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setEmail("production@digitalheroes.co.in");
                setPassword("AdminPress2026!");
                submitAuth(
                  "production@digitalheroes.co.in",
                  "AdminPress2026!",
                  false
                );
              }}
              className="mt-2.5 w-full rounded-xs bg-copper px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:opacity-90"
            >
              One-Click Login as Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
