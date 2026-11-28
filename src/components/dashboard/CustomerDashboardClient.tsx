"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  FileDown,
  Layers,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
} from "lucide-react";
import { ArtworkPreviewSvg } from "@/components/print/ArtworkPreviewSvg";
import { formatGBP } from "@/lib/pricing/engine";
import { parseCsvData } from "@/lib/print/csv";
import type {
  EmailNotificationLog,
  OrderRecord,
  Product,
  ProofRevision,
  SavedDesign,
  UserProfile,
} from "@/lib/types/domain";

export function CustomerDashboardClient({
  user,
  orders,
  savedDesigns,
  proofs,
  products,
  emailLogs,
}: {
  user: UserProfile;
  orders: OrderRecord[];
  savedDesigns: SavedDesign[];
  proofs: ProofRevision[];
  products: Product[];
  emailLogs: EmailNotificationLog[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<
    "orders" | "proofs" | "designs" | "profile"
  >("orders");
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [profileName, setProfileName] = useState(user.fullName);
  const [companyName, setCompanyName] = useState(user.companyName || "");
  const [vatNumber, setVatNumber] = useState(user.vatNumber || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const activeProofs = proofs.filter(
    (p) => p.status === "pending_review" || p.status === "changes_requested"
  );

  async function handleOneClickReorder(orderId: string) {
    setReorderingId(orderId);
    const res = await fetch(`/api/orders/${orderId}/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    setReorderingId(null);
    if (res.ok && data.order) {
      router.push(`/dashboard/orders/${data.order.id}?reordered=1`);
      router.refresh();
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg("Updating...");
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: profileName,
        companyName,
        vatNumber,
        phone,
      }),
    });
    if (res.ok) {
      setProfileMsg("Profile saved.");
      router.refresh();
    } else {
      setProfileMsg("Failed to save profile.");
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & Account Summary Strip */}
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-accent">
            § 10 · Customer Dashboard · Account Portal
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink">
            Welcome back,{" "}
            <span className="font-serif italic font-normal text-accent">
              {user.fullName}
            </span>
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-text">
            {user.email} · {user.companyName || "Individual Account"} · Status:{" "}
            <span className="font-bold text-accent uppercase">{user.status}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/studio/die-cut-vinyl-labels"
            className="rounded-sm bg-accent px-4 py-2.5 text-xs font-bold text-white hover:bg-accent-hover"
          >
            + Configure New Print Job
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-sm border border-hairline bg-surface p-4">
          <span className="font-mono text-[10px] uppercase text-slate-text">
            Orders Placed
          </span>
          <p className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
            {orders.length}
          </p>
        </div>
        <div className="rounded-sm border border-hairline bg-surface p-4">
          <span className="font-mono text-[10px] uppercase text-slate-text">
            Active Proofs Pending
          </span>
          <p className="mt-1 font-display text-2xl font-bold text-copper tabular-nums">
            {activeProofs.length}
          </p>
        </div>
        <div className="rounded-sm border border-hairline bg-surface p-4">
          <span className="font-mono text-[10px] uppercase text-slate-text">
            Saved Designs
          </span>
          <p className="mt-1 font-display text-2xl font-bold text-accent tabular-nums">
            {savedDesigns.length}
          </p>
        </div>
        <div className="rounded-sm border border-hairline bg-surface p-4">
          <span className="font-mono text-[10px] uppercase text-slate-text">
            Notifications
          </span>
          <p className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
            {emailLogs.length}
          </p>
        </div>
      </div>

      {/* Module Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-hairline pb-3 font-mono text-xs font-semibold">
        {[
          { id: "orders" as const, label: `Order History & Reorder (${orders.length})` },
          { id: "proofs" as const, label: `Proof Versions (${proofs.length})` },
          { id: "designs" as const, label: `Saved Designs & Scores (${savedDesigns.length})` },
          { id: "profile" as const, label: "Account, Profile & Alerts" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-sm px-3.5 py-2 transition ${
              tab === t.id
                ? "bg-ink text-paper"
                : "bg-surface text-slate-text hover:text-ink border border-hairline"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Order History + 1-Click Reorder + Invoices */}
      {tab === "orders" && (
        <div className="mt-6 space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-sm border border-hairline bg-surface p-8 text-center text-sm text-slate-text">
              No orders yet. Configure your first print job in the Studio!
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col justify-between gap-4 rounded-sm border border-hairline bg-surface p-5 lg:flex-row lg:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-ink">
                      {order.orderNumber}
                    </span>
                    <span className="rounded-xs bg-ink px-2 py-0.5 font-mono text-[10px] font-bold text-paper">
                      {order.status}
                    </span>
                    <span
                      className={`rounded-xs px-2 py-0.5 font-mono text-[10px] font-bold ${
                        order.productionUnlocked
                          ? "bg-accent-soft text-accent"
                          : "bg-copper-soft text-ink"
                      }`}
                    >
                      {order.productionUnlocked
                        ? `Proof v${order.approvedProofVersion} Approved`
                        : `Proof v${order.latestProofVersion} Pending`}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-ink">
                    {order.jobTitle}
                  </h3>
                  <p className="font-mono text-xs text-slate-text">
                    {order.productName} · {order.config.widthMm}×{order.config.heightMm}mm ·{" "}
                    {order.config.quantity} units ·{" "}
                    <strong className="text-ink">
                      {formatGBP(order.pricing.totalGross)}
                    </strong>{" "}
                    (incl. VAT)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/dashboard/orders/${order.id}`}
                    className="rounded-sm bg-accent px-3.5 py-2 text-xs font-bold text-white hover:bg-accent-hover"
                  >
                    Inspect &amp; Proof v{order.latestProofVersion}
                  </Link>
                  <button
                    type="button"
                    disabled={reorderingId === order.id}
                    onClick={() => handleOneClickReorder(order.id)}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-paper px-3 py-2 text-xs font-semibold text-ink hover:border-ink disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-accent" />
                    {reorderingId === order.id ? "Reordering..." : "1-Click Reorder"}
                  </button>
                  <a
                    href={`/api/orders/${order.id}/invoice`}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-paper px-3 py-2 text-xs font-semibold text-ink hover:border-ink"
                  >
                    <FileDown className="h-3.5 w-3.5 text-slate-text" />
                    VAT Receipt PDF
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. Active & Versioned Proofs */}
      {tab === "proofs" && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {proofs.map((proof) => {
            const ord = orders.find((o) => o.id === proof.orderId);
            return (
              <div
                key={proof.id}
                className="flex flex-col justify-between rounded-sm border border-hairline bg-surface p-5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-ink">
                      {ord?.orderNumber || "ORDER"} · Revision v{proof.version}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-xs px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        proof.status === "approved"
                          ? "bg-accent-soft text-accent"
                          : proof.status === "pending_review"
                            ? "bg-copper-soft text-ink"
                            : "bg-paper text-slate-text"
                      }`}
                    >
                      {proof.status === "approved" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {proof.status.replace("_", " ")}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-ink">
                    {ord?.jobTitle}
                  </h3>
                  <p className="mt-1 font-mono text-[11px] text-slate-text">
                    Preflight Score: {proof.preflightScore}/100 · Created by{" "}
                    {proof.createdByName}
                  </p>
                </div>

                <Link
                  href={`/dashboard/orders/${proof.orderId}`}
                  className="mt-4 inline-flex items-center justify-center rounded-sm border border-ink bg-ink px-3.5 py-2 text-xs font-bold text-paper hover:bg-accent hover:border-accent"
                >
                  Open Proof Review &amp; Audit Log
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Saved Designs & Preflight Scores */}
      {tab === "designs" && (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {savedDesigns.map((sd) => {
            const product =
              products.find((p) => p.id === sd.productId) || products[0];
            const firstRow = sd.design.variableDataCsv
              ? parseCsvData(sd.design.variableDataCsv).rows[0] ?? null
              : null;

            return (
              <div
                key={sd.id}
                className="flex flex-col justify-between rounded-sm border border-hairline bg-surface overflow-hidden"
              >
                <div>
                  <div className="checker-cut-bg flex items-center justify-center p-5 border-b border-hairline aspect-[16/10]">
                    {product && (
                      <div className="w-full max-w-[220px]">
                        <ArtworkPreviewSvg
                          product={product}
                          widthMm={sd.config.widthMm}
                          heightMm={sd.config.heightMm}
                          design={sd.design}
                          rowData={firstRow}
                          showTechnicalGuides={false}
                        />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase text-accent">
                        {sd.divisionSlug}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-xs bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                        <ShieldCheck className="h-3 w-3" /> Score {sd.preflightScore}/100
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-bold text-ink">
                      {sd.title}
                    </h3>
                    <p className="mt-1 font-mono text-[11px] text-slate-text">
                      {sd.config.widthMm}×{sd.config.heightMm}mm ·{" "}
                      {sd.config.materialName} · {sd.config.quantity} units
                    </p>
                  </div>
                </div>

                <div className="border-t border-hairline bg-paper/60 px-4 py-3">
                  <Link
                    href={`/studio/${sd.config.productSlug}?designId=${sd.id}`}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-sm bg-ink px-3 py-2 text-xs font-bold text-paper hover:bg-accent"
                  >
                    <Layers className="h-3.5 w-3.5" /> Reopen &amp; Order Saved Design
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Profile Settings & Notification Feed */}
      {tab === "profile" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveProfile}
            className="space-y-4 rounded-sm border border-hairline bg-surface p-6 lg:col-span-6"
          >
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <User className="h-4 w-4 text-accent" />
              <h2 className="font-display text-base font-bold text-ink">
                Account &amp; Profile Status
              </h2>
            </div>

            {profileMsg && (
              <p className="font-mono text-xs font-semibold text-accent">
                {profileMsg}
              </p>
            )}

            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-text">
                Full Name
              </label>
              <input
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-text">
                Company / Organization
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-text">
                  VAT Registration
                </label>
                <input
                  type="text"
                  value={vatNumber}
                  onChange={(e) => setVatNumber(e.target.value)}
                  className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 font-mono text-sm text-ink"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-text">
                  Phone
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 font-mono text-sm text-ink"
                />
              </div>
            </div>

            <button
              type="submit"
              className="rounded-sm bg-accent px-4 py-2.5 text-xs font-bold text-white hover:bg-accent-hover"
            >
              Update Account Details
            </button>
          </form>

          <div className="rounded-sm border border-hairline bg-surface p-6 lg:col-span-6">
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <Mail className="h-4 w-4 text-accent" />
              <h2 className="font-display text-base font-bold text-ink">
                Email Notification Alerts
              </h2>
            </div>
            <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto">
              {emailLogs.length === 0 ? (
                <p className="text-xs text-slate-text">No alerts recorded yet.</p>
              ) : (
                emailLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-sm border border-hairline bg-paper p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-text">
                      <span className="font-bold text-accent uppercase">
                        {log.eventType.replace("_", " ")}
                      </span>
                      <span>{log.createdAt.slice(0, 16).replace("T", " ")}</span>
                    </div>
                    <p className="mt-1 font-bold text-ink">{log.subject}</p>
                    <p className="mt-1 text-[11px] text-slate-text">
                      {log.bodyPreview}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
