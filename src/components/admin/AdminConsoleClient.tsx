"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderArchive,
  Lock,
  Mail,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  Users,
} from "lucide-react";
import { formatGBP } from "@/lib/pricing/engine";
import {
  ORDER_PIPELINE_STAGES,
  type Division,
  type EmailNotificationLog,
  type OrderPipelineStatus,
  type OrderRecord,
  type Product,
  type UserProfile,
} from "@/lib/types/domain";

interface AdminAnalyticsData {
  totalOrders: number;
  totalUsers: number;
  totalUnits: number;
  unlockedCount: number;
  lockedCount: number;
  totalRevenueGross: number;
  totalRevenueNet: number;
  totalVat: number;
  byStage: Record<OrderPipelineStatus, number>;
  byDivision: Array<{
    slug: string;
    name: string;
    orders: number;
    units: number;
    revenueGross: number;
  }>;
}

export function AdminConsoleClient({
  initialOrders,
  divisions,
  products,
  users,
  analytics,
  emailLogs,
}: {
  initialOrders: OrderRecord[];
  divisions: Division[];
  products: Product[];
  users: UserProfile[];
  analytics: AdminAnalyticsData;
  emailLogs: EmailNotificationLog[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<
    "pipeline" | "archive" | "analytics" | "users" | "catalog"
  >("pipeline");
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [divisionFilter, setDivisionFilter] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [toast, setToast] = useState<{ kind: "ok" | "err"; msg: string } | null>(
    null
  );

  // New Division scalability form (§14)
  const [newDivName, setNewDivName] = useState("");
  const [newDivSlug, setNewDivSlug] = useState("");
  const [newDivTagline, setNewDivTagline] = useState("");

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (tab === "archive") {
        if (o.status !== "COMPLETED") return false;
      } else if (statusFilter !== "ALL" && o.status !== statusFilter) {
        return false;
      }
      if (divisionFilter !== "ALL" && o.divisionSlug !== divisionFilter) {
        return false;
      }
      if (dateFrom && o.createdAt.slice(0, 10) < dateFrom) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${o.orderNumber} ${o.customerName} ${o.customerEmail} ${o.jobTitle} ${o.productName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, tab, statusFilter, divisionFilter, dateFrom, search]);

  async function handleAdvanceStatus(
    orderId: string,
    toStatus: OrderPipelineStatus
  ) {
    setToast(null);
    const res = await fetch(`/api/admin/orders/${orderId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setToast({ kind: "err", msg: data.error || "Could not advance stage" });
      return;
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? data.order : o))
    );
    setToast({
      kind: "ok",
      msg: `${data.order.orderNumber} moved to ${toStatus}. Notification sent.`,
    });
    router.refresh();
  }

  async function handleToggleUserStatus(u: UserProfile) {
    const nextStatus = u.status === "active" ? "suspended" : "active";
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId: u.id, status: nextStatus }),
    });
    if (res.ok) {
      setToast({
        kind: "ok",
        msg: `Updated ${u.email} status to ${nextStatus}.`,
      });
      router.refresh();
    }
  }

  async function handleAddDivision(e: React.FormEvent) {
    e.preventDefault();
    if (!newDivName.trim() || !newDivSlug.trim()) return;
    const cleanSlug = newDivSlug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-");
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "division",
        data: {
          id: `div-${cleanSlug}`,
          slug: cleanSlug,
          name: newDivName.trim(),
          code: `DIV · 0${divisions.length + 1}`,
          tagline: newDivTagline.trim() || "Parameter-driven print division",
          description:
            newDivTagline.trim() ||
            "Configurable custom print division added via admin console.",
          leadTimeDays: "2–4 business days",
          accentHex: "#235347",
          sortOrder: divisions.length + 1,
          isActive: true,
        },
      }),
    });
    if (res.ok) {
      setNewDivName("");
      setNewDivSlug("");
      setNewDivTagline("");
      setToast({
        kind: "ok",
        msg: `Division "${newDivName}" created without code rework.`,
      });
      router.refresh();
    }
  }

  const maxDivRev = Math.max(
    1,
    ...analytics.byDivision.map((d) => d.revenueGross)
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-copper">
            § 11 · Internal Production Console · Quote to Completed
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink">
            Production{" "}
            <span className="font-serif italic font-normal text-accent">
              pipeline &amp; press output.
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/orders/all/xero?format=csv"
            className="inline-flex items-center gap-1.5 rounded-sm border border-ink bg-ink px-3.5 py-2 font-mono text-xs font-bold text-paper hover:bg-accent hover:border-accent"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Export All Xero CSV
          </a>
        </div>
      </div>

      {/* Pipeline Summary KPIs */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-sm border border-hairline bg-surface p-3.5">
          <span className="font-mono text-[10px] uppercase text-slate-text">
            Total Jobs
          </span>
          <p className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
            {analytics.totalOrders}
          </p>
        </div>
        <div className="rounded-sm border border-hairline bg-surface p-3.5">
          <span className="font-mono text-[10px] uppercase text-slate-text">
            Gross Revenue
          </span>
          <p className="mt-1 font-display text-2xl font-bold text-accent tabular-nums">
            {formatGBP(analytics.totalRevenueGross)}
          </p>
        </div>
        <div className="rounded-sm border border-hairline bg-surface p-3.5">
          <span className="font-mono text-[10px] uppercase text-slate-text">
            Units Queued
          </span>
          <p className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
            {analytics.totalUnits}
          </p>
        </div>
        <div className="rounded-sm border border-hairline bg-surface p-3.5">
          <span className="font-mono text-[10px] uppercase text-slate-text">
            Files Unlocked
          </span>
          <p className="mt-1 font-display text-2xl font-bold text-accent tabular-nums">
            {analytics.unlockedCount}
          </p>
        </div>
        <div className="rounded-sm border border-hairline bg-surface p-3.5">
          <span className="font-mono text-[10px] uppercase text-slate-text">
            Approval Locked
          </span>
          <p className="mt-1 font-display text-2xl font-bold text-copper tabular-nums">
            {analytics.lockedCount}
          </p>
        </div>
        <div className="rounded-sm border border-hairline bg-surface p-3.5">
          <span className="font-mono text-[10px] uppercase text-slate-text">
            Accounts
          </span>
          <p className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
            {analytics.totalUsers}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-hairline pb-3 font-mono text-xs font-semibold">
        {[
          { id: "pipeline" as const, icon: FolderArchive, label: "Job Pipeline" },
          { id: "archive" as const, icon: Archive, label: "Completed Archive" },
          { id: "analytics" as const, icon: BarChart3, label: "Reports & Alerts" },
          { id: "users" as const, icon: Users, label: "User Management" },
          { id: "catalog" as const, icon: Settings2, label: "Divisions & Products" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-sm px-3.5 py-2 transition ${
              tab === item.id
                ? "bg-ink text-paper"
                : "border border-hairline bg-surface text-slate-text hover:text-ink"
            }`}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {toast && (
        <div
          className={`mt-4 flex items-center gap-2 rounded-sm border px-4 py-2.5 text-xs font-semibold ${
            toast.kind === "ok"
              ? "border-accent bg-accent-soft text-accent"
              : "border-red-300 bg-red-50 text-red-800"
          }`}
        >
          {toast.kind === "err" && <ShieldAlert className="h-4 w-4" />}
          {toast.msg}
        </div>
      )}

      {/* JOB PIPELINE & ARCHIVE */}
      {(tab === "pipeline" || tab === "archive") && (
        <div className="mt-6 space-y-4">
          {/* Search & Filters */}
          <div className="grid gap-3 rounded-sm border border-hairline bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-text" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Order ID, customer, job title..."
                className="w-full rounded-sm border border-hairline bg-paper pl-9 pr-3 py-2 text-xs text-ink"
              />
            </div>

            {tab === "pipeline" && (
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-sm border border-hairline bg-paper px-3 py-2 font-mono text-xs text-ink"
              >
                <option value="ALL">All Pipeline Stages</option>
                {ORDER_PIPELINE_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s} ({analytics.byStage[s] || 0})
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter by division"
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value)}
              className="rounded-sm border border-hairline bg-paper px-3 py-2 font-mono text-xs text-ink"
            >
              <option value="ALL">All 6 Product Divisions</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Filter from date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-sm border border-hairline bg-paper px-3 py-2 font-mono text-xs text-ink"
            />
          </div>

          {/* Job List */}
          <div className="space-y-3">
            {filteredOrders.length === 0 ? (
              <div className="rounded-sm border border-hairline bg-surface p-8 text-center text-xs text-slate-text">
                No jobs match the active filters.
              </div>
            ) : (
              filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-sm border border-hairline bg-surface p-4 sm:p-5"
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="font-mono text-xs font-bold text-ink underline decoration-accent/50 hover:text-accent"
                        >
                          {order.orderNumber}
                        </Link>
                        <span className="rounded-xs bg-ink px-2 py-0.5 font-mono text-[10px] font-bold text-paper">
                          {order.status}
                        </span>
                        {order.productionUnlocked ? (
                          <span className="inline-flex items-center gap-1 rounded-xs bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                            <CheckCircle2 className="h-3 w-3" />
                            READY · v{order.approvedProofVersion} APPROVED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-xs bg-copper-soft px-2 py-0.5 font-mono text-[10px] font-bold text-ink">
                            <Lock className="h-3 w-3 text-copper" />
                            LOCKED · AWAITING PROOF
                          </span>
                        )}
                        {order.variableRowCount > 0 && (
                          <span className="rounded-xs border border-hairline bg-paper px-2 py-0.5 font-mono text-[10px] text-slate-text">
                            CSV: {order.variableRowCount} rows
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-base font-bold text-ink">
                        {order.jobTitle}
                      </h3>
                      <p className="font-mono text-[11px] text-slate-text">
                        {order.customerName} ({order.customerEmail}) ·{" "}
                        {order.config.widthMm}×{order.config.heightMm}mm ·{" "}
                        {order.config.quantity} units ·{" "}
                        <strong className="text-ink">
                          {formatGBP(order.pricing.totalGross)}
                        </strong>
                      </p>
                      <p className="font-mono text-[10px] text-slate-text/80">
                        Dir: {order.outputFolderName}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Advance pipeline dropdown */}
                      <select
                        aria-label={`Pipeline stage for ${order.orderNumber}`}
                        value={order.status}
                        onChange={(e) =>
                          handleAdvanceStatus(
                            order.id,
                            e.target.value as OrderPipelineStatus
                          )
                        }
                        className="rounded-sm border border-hairline bg-paper px-2.5 py-2 font-mono text-xs font-semibold text-ink"
                      >
                        {ORDER_PIPELINE_STAGES.map((st) => (
                          <option key={st} value={st}>
                            Stage: {st}
                          </option>
                        ))}
                      </select>

                      {order.productionUnlocked ? (
                        <>
                          <a
                            href={`/api/admin/orders/${order.id}/production-files?format=zip`}
                            className="inline-flex items-center gap-1.5 rounded-sm bg-accent px-3 py-2 font-mono text-xs font-bold text-white hover:bg-accent-hover"
                          >
                            <Download className="h-3.5 w-3.5" />
                            ZIP Bundle
                          </a>
                          <a
                            href={`/api/admin/orders/${order.id}/production-files?format=pdf`}
                            className="inline-flex items-center gap-1 rounded-sm border border-hairline bg-paper px-2.5 py-2 font-mono text-xs font-semibold text-ink hover:border-ink"
                          >
                            PDF
                          </a>
                          <a
                            href={`/api/admin/orders/${order.id}/production-files?format=png`}
                            className="inline-flex items-center gap-1 rounded-sm border border-hairline bg-paper px-2.5 py-2 font-mono text-xs font-semibold text-ink hover:border-ink"
                          >
                            300DPI PNG
                          </a>
                        </>
                      ) : (
                        <span
                          title="Blocked until customer approves proof"
                          className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-paper px-3 py-2 font-mono text-xs text-slate-text opacity-65"
                        >
                          <Lock className="h-3.5 w-3.5" /> Files Locked
                        </span>
                      )}

                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="rounded-sm border border-ink px-3 py-2 font-mono text-xs font-bold text-ink hover:bg-ink hover:text-paper"
                      >
                        Inspect
                      </Link>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ANALYTICS & EMAIL LOGS */}
      {tab === "analytics" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="rounded-sm border border-hairline bg-surface p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-ink">
              Revenue &amp; Unit Throughput by Division
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-text">
              Net Revenue: {formatGBP(analytics.totalRevenueNet)} · VAT Collected:{" "}
              {formatGBP(analytics.totalVat)}
            </p>
            <div className="mt-5 space-y-4">
              {analytics.byDivision.map((d) => {
                const pct = Math.round((d.revenueGross / maxDivRev) * 100);
                return (
                  <div key={d.slug}>
                    <div className="flex justify-between font-mono text-xs">
                      <span className="font-bold text-ink">{d.name}</span>
                      <span className="text-slate-text tabular-nums">
                        {d.orders} orders · {d.units} units ·{" "}
                        <strong className="text-accent">
                          {formatGBP(d.revenueGross)}
                        </strong>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full rounded-xs bg-paper overflow-hidden border border-hairline">
                      <div
                        className="h-full bg-accent"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-sm border border-hairline bg-surface p-6 lg:col-span-5">
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <Mail className="h-4 w-4 text-accent" />
              <h2 className="font-display text-lg font-bold text-ink">
                Automated Email Alerts Log
              </h2>
            </div>
            <div className="mt-4 max-h-96 space-y-2.5 overflow-y-auto">
              {emailLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xs border border-hairline bg-paper p-3 text-xs"
                >
                  <div className="flex justify-between font-mono text-[10px] text-slate-text">
                    <span className="font-bold text-accent">{log.recipientEmail}</span>
                    <span>{log.status}</span>
                  </div>
                  <p className="mt-1 font-bold text-ink">{log.subject}</p>
                  <p className="mt-0.5 text-[11px] text-slate-text">
                    {log.bodyPreview}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* USER MANAGEMENT */}
      {tab === "users" && (
        <div className="mt-6 overflow-x-auto rounded-sm border border-hairline bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-paper font-mono text-[11px] uppercase text-slate-text">
              <tr>
                <th className="px-4 py-3">Name / Company</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <div className="font-bold text-ink">{u.fullName}</div>
                    <div className="text-[11px] text-slate-text">
                      {u.companyName || "—"}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono">{u.email}</td>
                  <td className="px-4 py-3 font-mono font-bold uppercase text-accent">
                    {u.role}
                  </td>
                  <td className="px-4 py-3 font-mono uppercase">{u.status}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleToggleUserStatus(u)}
                      className="rounded-xs border border-hairline bg-paper px-2.5 py-1 font-mono text-[11px] font-semibold hover:border-ink"
                    >
                      {u.status === "active" ? "Suspend" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* SCALABLE DIVISIONS & PRODUCTS CATALOG (§14) */}
      {tab === "catalog" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-ink">
              Active Parameter-Driven Products ({products.length})
            </h2>
            {products.map((p) => (
              <div
                key={p.id}
                className="rounded-sm border border-hairline bg-surface p-4 text-xs"
              >
                <div className="flex items-center justify-between font-mono text-[10px] text-accent">
                  <span className="font-bold uppercase">{p.divisionSlug}</span>
                  <span>
                    {p.minWidthMm}–{p.maxWidthMm} × {p.minHeightMm}–{p.maxHeightMm}mm ·{" "}
                    {p.dpiTarget} DPI
                  </span>
                </div>
                <h3 className="mt-1 font-display text-base font-bold text-ink">
                  {p.name}
                </h3>
                <p className="mt-1 text-slate-text">
                  {p.materials.length} materials · {p.finishes.length} finishes ·{" "}
                  {p.volumeTiers.length} volume tiers · {p.cutoutZones.length} cutouts
                </p>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddDivision}
            className="space-y-3 rounded-sm border border-hairline bg-surface p-5 lg:col-span-5 self-start"
          >
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <Plus className="h-4 w-4 text-accent" />
              <h2 className="font-display text-base font-bold text-ink">
                Add New Division (Zero Code Rework)
              </h2>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-text">
                Division Name
              </label>
              <input
                type="text"
                required
                value={newDivName}
                onChange={(e) => setNewDivName(e.target.value)}
                placeholder="e.g. Packaging Sleeves"
                className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-text">
                Division Slug
              </label>
              <input
                type="text"
                required
                value={newDivSlug}
                onChange={(e) => setNewDivSlug(e.target.value)}
                placeholder="packaging-sleeves"
                className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-text">
                Tagline
              </label>
              <input
                type="text"
                value={newDivTagline}
                onChange={(e) => setNewDivTagline(e.target.value)}
                placeholder="Custom belly bands & retail box wraps"
                className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-sm bg-accent px-4 py-2.5 text-xs font-bold text-white hover:bg-accent-hover"
            >
              Register Division in Catalogue
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
