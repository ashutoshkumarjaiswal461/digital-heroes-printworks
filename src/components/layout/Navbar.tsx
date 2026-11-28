"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LayoutGrid,
  Menu,
  Printer,
  ShieldCheck,
  UserCheck,
  X,
  LogOut,
  LogIn,
} from "lucide-react";
import type { UserProfile } from "@/lib/types/domain";

export function Navbar({ user }: { user: UserProfile | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    setLoggingOut(false);
    router.push("/");
    router.refresh();
  }

  const navLinks = [
    { href: "/#divisions", label: "6 Divisions" },
    { href: "/#calculator", label: "Price Calculator" },
    { href: "/gallery", label: "Work Gallery" },
    { href: "/studio/tyvek-race-bibs", label: "Print Studio" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-paper/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-ink text-paper transition-colors group-hover:bg-accent">
            <Printer className="h-4 w-4" />
          </div>
          <div>
            <div className="font-display text-sm font-bold tracking-tight text-ink sm:text-base">
              digital<span className="text-accent">.</span>heroes
              <span className="ml-1.5 font-mono text-[10px] font-medium uppercase tracking-widest text-slate-text">
                printworks
              </span>
            </div>
            <p className="hidden font-mono text-[10px] uppercase tracking-wider text-slate-text sm:block">
              6-Division Web-to-Print Platform
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-ink transition-colors hover:text-accent"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {user ? (
            <>
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-sm border border-copper bg-copper-soft px-3 py-1.5 font-mono text-xs font-semibold text-ink transition hover:bg-copper hover:text-white"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Production Console
                </Link>
              )}
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
              >
                <UserCheck className="h-3.5 w-3.5 text-accent" />
                {user.fullName.split(" ")[0] || "Dashboard"}
              </Link>
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1 rounded-sm px-2.5 py-1.5 text-xs font-medium text-slate-text transition hover:text-ink"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-ink"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
              <Link
                href="/studio/die-cut-vinyl-labels"
                className="inline-flex items-center gap-1.5 rounded-sm bg-accent px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-accent-hover"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Start Designing
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-hairline bg-surface text-ink md:hidden"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-hairline bg-surface px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="text-sm font-medium text-ink hover:text-accent"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-hairline pt-3">
              {user ? (
                <>
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className="rounded-sm border border-hairline bg-paper px-3 py-2 text-center text-sm font-semibold text-ink"
                  >
                    Customer Dashboard ({user.fullName})
                  </Link>
                  {user.role === "admin" && (
                    <Link
                      href="/admin"
                      onClick={() => setOpen(false)}
                      className="rounded-sm bg-copper px-3 py-2 text-center text-sm font-semibold text-white"
                    >
                      Admin Production Console
                    </Link>
                  )}
                  <button
                    onClick={() => {
                      setOpen(false);
                      handleLogout();
                    }}
                    className="rounded-sm border border-hairline px-3 py-2 text-sm text-slate-text"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="rounded-sm border border-hairline bg-paper px-3 py-2 text-center text-sm font-semibold text-ink"
                  >
                    Sign In / Create Account
                  </Link>
                  <Link
                    href="/studio/die-cut-vinyl-labels"
                    onClick={() => setOpen(false)}
                    className="rounded-sm bg-accent px-3 py-2 text-center text-sm font-semibold text-white"
                  >
                    Launch Print Studio
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
