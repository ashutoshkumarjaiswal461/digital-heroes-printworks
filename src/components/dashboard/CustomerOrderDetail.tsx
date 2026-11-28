"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Lock,
  MessageSquareWarning,
  RefreshCw,
} from "lucide-react";
import { ArtworkPreviewSvg } from "@/components/print/ArtworkPreviewSvg";
import { formatGBP } from "@/lib/pricing/engine";
import { parseCsvData } from "@/lib/print/csv";
import {
  ORDER_PIPELINE_STAGES,
  type OrderRecord,
  type OrderStatusLog,
  type Product,
  type ProofAuditLog,
  type ProofRevision,
} from "@/lib/types/domain";

export function CustomerOrderDetail({
  order,
  product,
  proofs,
  proofLogs,
  statusLogs,
}: {
  order: OrderRecord;
  product: Product;
  proofs: ProofRevision[];
  proofLogs: ProofAuditLog[];
  statusLogs: OrderStatusLog[];
}) {
  const router = useRouter();
  const [selectedVersion, setSelectedVersion] = useState(
    proofs[0]?.version ?? 1
  );
  const [rowIndex, setRowIndex] = useState(0);
  const [showGuides, setShowGuides] = useState(true);
  const [changeComment, setChangeComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeProof = useMemo(
    () => proofs.find((p) => p.version === selectedVersion) || proofs[0],
    [proofs, selectedVersion]
  );

  const parsedCsv = useMemo(
    () => parseCsvData(activeProof?.design.variableDataCsv || ""),
    [activeProof]
  );
  const currentRow =
    parsedCsv.rows.length > 0
      ? parsedCsv.rows[Math.min(rowIndex, parsedCsv.rows.length - 1)]
      : null;

  const isLatest = activeProof?.version === proofs[0]?.version;

  async function handleProofAction(action: "approve" | "request_changes") {
    setBusy(true);
    setFeedback(null);
    const res = await fetch(`/api/proofs/${order.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        comment:
          action === "approve"
            ? `Customer approved Proof v${activeProof?.version}`
            : changeComment,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setFeedback(data.error || "Proof update failed");
      return;
    }
    setChangeComment("");
    setFeedback(
      action === "approve"
        ? `Proof v${activeProof?.version} approved! Job unlocked for production.`
        : `Revision request logged on Proof v${activeProof?.version}.`
    );
    router.refresh();
  }

  async function handleReorder() {
    setBusy(true);
    const res = await fetch(`/api/orders/${order.id}/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    setBusy(false);
    if (res.ok && data.order) {
      router.push(`/dashboard/orders/${data.order.id}`);
      router.refresh();
    }
  }

  const stageIdx = ORDER_PIPELINE_STAGES.indexOf(order.status);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 font-mono text-xs text-slate-text hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
              {order.jobTitle}
            </h1>
            <span className="rounded-xs bg-ink px-2.5 py-1 font-mono text-xs font-bold text-paper">
              {order.orderNumber}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleReorder}
            className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-ink"
          >
            <RefreshCw className="h-3.5 w-3.5 text-accent" /> 1-Click Reorder
          </button>
          <a
            href={`/api/orders/${order.id}/invoice`}
            className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-ink"
          >
            <FileDown className="h-3.5 w-3.5 text-accent" /> Download VAT Receipt
          </a>
        </div>
      </div>

      {/* Pipeline Tracker */}
      <div className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {ORDER_PIPELINE_STAGES.map((stage, idx) => {
          const done = idx <= stageIdx;
          const active = idx === stageIdx;
          return (
            <div
              key={stage}
              className={`rounded-sm border p-2.5 font-mono text-[11px] font-bold ${
                active
                  ? "border-accent bg-accent text-white"
                  : done
                    ? "border-accent/40 bg-accent-soft text-accent"
                    : "border-hairline bg-surface text-slate-text"
              }`}
            >
              <span className="block text-[9px] opacity-75">0{idx + 1}</span>
              {stage}
            </div>
          );
        })}
      </div>

      {feedback && (
        <div className="mt-5 rounded-sm border border-accent bg-accent-soft px-4 py-3 text-xs font-semibold text-accent">
          {feedback}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left: Interactive Versioned Proof Viewer */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-hairline bg-surface px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] font-bold uppercase text-slate-text">
                Proof Revisions:
              </span>
              {proofs.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedVersion(p.version)}
                  className={`rounded-xs border px-2.5 py-1 font-mono text-xs font-bold ${
                    p.version === activeProof?.version
                      ? "border-ink bg-ink text-paper"
                      : "border-hairline bg-paper text-slate-text"
                  }`}
                >
                  v{p.version} ({p.status.replace("_", " ")})
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowGuides((v) => !v)}
              className="rounded-xs border border-hairline bg-paper px-2.5 py-1 font-mono text-[11px] font-semibold text-ink"
            >
              {showGuides ? "Hide Safe/Bleed Guides" : "Show Safe/Bleed Guides"}
            </button>
          </div>

          <div className="checker-cut-bg flex flex-col items-center justify-center rounded-sm border border-hairline p-6">
            {activeProof && (
              <div className="w-full max-w-[460px]">
                <ArtworkPreviewSvg
                  product={product}
                  widthMm={activeProof.config.widthMm}
                  heightMm={activeProof.config.heightMm}
                  design={activeProof.design}
                  rowData={currentRow}
                  showTechnicalGuides={showGuides}
                />
              </div>
            )}

            {parsedCsv.rows.length > 0 && (
              <div className="mt-4 flex items-center gap-3 rounded-sm border border-hairline bg-surface px-3 py-1.5 font-mono text-xs">
                <button
                  type="button"
                  onClick={() => setRowIndex((i) => Math.max(0, i - 1))}
                  className="p-0.5 hover:text-accent"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span>
                  Variable Row {rowIndex + 1} of {parsedCsv.rows.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRowIndex((i) =>
                      Math.min(parsedCsv.rows.length - 1, i + 1)
                    )
                  }
                  className="p-0.5 hover:text-accent"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Approval Gate Actions & Audit Log */}
        <div className="space-y-4 lg:col-span-5">
          {/* Approval Box */}
          <div className="rounded-sm border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-ink">
                Proof v{activeProof?.version} Sign-Off Gate
              </h2>
              {order.productionUnlocked ? (
                <span className="inline-flex items-center gap-1 rounded-xs bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                  <CheckCircle2 className="h-3 w-3" /> UNLOCKED
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-xs bg-copper-soft px-2 py-0.5 font-mono text-[10px] font-bold text-ink">
                  <Lock className="h-3 w-3 text-copper" /> LOCKED
                </span>
              )}
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-text">
              Press-ready files remain locked until you approve the latest proof
              version. What you approve above is mathematically identical to press
              output.
            </p>

            {isLatest && activeProof?.status === "pending_review" && (
              <div className="mt-4 space-y-3 border-t border-hairline pt-4">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleProofAction("approve")}
                  className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent px-4 py-3 text-xs font-bold text-white hover:bg-accent-hover disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Approve Proof v{activeProof.version} for Production
                </button>

                <div className="space-y-2 pt-2">
                  <textarea
                    rows={2}
                    value={changeComment}
                    onChange={(e) => setChangeComment(e.target.value)}
                    placeholder="Need adjustments? Describe the required changes..."
                    className="w-full rounded-sm border border-hairline bg-paper p-2.5 text-xs text-ink"
                  />
                  <button
                    type="button"
                    disabled={busy || !changeComment.trim()}
                    onClick={() => handleProofAction("request_changes")}
                    className="flex w-full items-center justify-center gap-2 rounded-sm border border-copper bg-copper-soft px-4 py-2 text-xs font-bold text-ink hover:bg-copper hover:text-white disabled:opacity-50"
                  >
                    <MessageSquareWarning className="h-3.5 w-3.5" />
                    Request Revision on v{activeProof.version}
                  </button>
                </div>
              </div>
            )}

            {activeProof?.status === "changes_requested" && (
              <div className="mt-4 rounded-sm border border-copper bg-copper-soft p-3 text-xs text-ink">
                Revision requested. Our prepress team will post Proof v
                {activeProof.version + 1} shortly for your final approval.
              </div>
            )}
          </div>

          {/* Order Specs */}
          <div className="rounded-sm border border-hairline bg-surface p-5 font-mono text-xs">
            <h3 className="font-bold uppercase tracking-wider text-slate-text">
              Production Specs &amp; Billing
            </h3>
            <dl className="mt-3 space-y-2 tabular-nums">
              <div className="flex justify-between">
                <dt className="text-slate-text">Dimensions</dt>
                <dd className="font-bold text-ink">
                  {order.config.widthMm} × {order.config.heightMm} mm
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-text">Substrate</dt>
                <dd className="text-ink">{order.config.materialName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-text">Quantity</dt>
                <dd className="font-bold text-ink">{order.config.quantity} units</dd>
              </div>
              <div className="flex justify-between border-t border-hairline pt-2 font-bold">
                <dt>Total Paid (incl. VAT)</dt>
                <dd className="text-accent">{formatGBP(order.pricing.totalGross)}</dd>
              </div>
            </dl>
          </div>

          {/* Proof Audit Log */}
          <div className="rounded-sm border border-hairline bg-surface p-5">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-text">
              Version &amp; Approval Audit Log
            </h3>
            <div className="mt-3 space-y-2.5">
              {proofLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xs border border-hairline bg-paper p-2.5 text-xs"
                >
                  <div className="flex justify-between font-mono text-[10px] text-slate-text">
                    <span className="font-bold text-ink uppercase">
                      v{log.version} · {log.action.replace("_", " ")}
                    </span>
                    <span>{log.createdAt.slice(0, 16).replace("T", " ")}</span>
                  </div>
                  <p className="mt-1 font-medium text-ink">
                    {log.actorName} ({log.actorRole})
                  </p>
                  {log.comment && (
                    <p className="mt-0.5 text-[11px] text-slate-text">
                      “{log.comment}”
                    </p>
                  )}
                </div>
              ))}
              {statusLogs.map((sl) => (
                <div
                  key={sl.id}
                  className="rounded-xs border border-hairline/70 bg-paper/60 p-2 font-mono text-[10px] text-slate-text"
                >
                  Pipeline: {sl.fromStatus || "START"} → {sl.toStatus} · {sl.note}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
