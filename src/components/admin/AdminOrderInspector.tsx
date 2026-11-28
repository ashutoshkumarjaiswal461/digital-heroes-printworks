"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCode2,
  FileSpreadsheet,
  Lock,
  Play,
  Upload,
} from "lucide-react";
import { ArtworkPreviewSvg } from "@/components/print/ArtworkPreviewSvg";
import { parseCsvData } from "@/lib/print/csv";
import {
  ORDER_PIPELINE_STAGES,
  type OrderPipelineStatus,
  type OrderRecord,
  type Product,
  type ProductionFileRecord,
  type ProofAuditLog,
  type ProofRevision,
} from "@/lib/types/domain";

interface GeneratedFileSummary {
  fileName: string;
  relativePath: string;
  fileType: string;
  rowIndex: number | null;
  sizeBytes: number;
}

export function AdminOrderInspector({
  order,
  product,
  proofs,
  proofLogs,
  initialProductionFiles,
}: {
  order: OrderRecord;
  product: Product;
  proofs: ProofRevision[];
  proofLogs: ProofAuditLog[];
  initialProductionFiles: ProductionFileRecord[];
}) {
  const router = useRouter();
  const [rowIdx, setRowIdx] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [generatedList, setGeneratedList] = useState<GeneratedFileSummary[]>(
    initialProductionFiles.map((f) => ({
      fileName: f.fileName,
      relativePath: f.relativePath,
      fileType: f.fileType,
      rowIndex: f.rowIndex ?? null,
      sizeBytes: f.fileSizeBytes,
    }))
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");

  const latestProof = proofs[0];
  const parsedCsv = parseCsvData(order.design.variableDataCsv || "");
  const activeRow =
    parsedCsv.rows.length > 0
      ? parsedCsv.rows[Math.min(rowIdx, parsedCsv.rows.length - 1)]
      : null;

  async function handleGenerateBundle() {
    setGenerating(true);
    setNotice(null);
    const res = await fetch(
      `/api/admin/orders/${order.id}/production-files`,
      { method: "POST" }
    );
    const data = await res.json();
    setGenerating(false);
    if (!res.ok) {
      setNotice(data.error || "Failed generating production files");
      return;
    }
    setGeneratedList(data.files || []);
    setNotice(
      `Generated ${data.files.length} production file(s) in ${data.folderName} (${data.effectiveDpi} DPI).`
    );
    router.refresh();
  }

  async function handlePipelineChange(toStatus: OrderPipelineStatus) {
    setNotice(null);
    const res = await fetch(`/api/admin/orders/${order.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || "Stage move blocked");
      return;
    }
    setNotice(`Moved to ${toStatus}. Customer notification logged.`);
    router.refresh();
  }

  async function handlePostRevisedProof() {
    setNotice(null);
    const res = await fetch(`/api/proofs/${order.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_revision",
        comment:
          revisionNote.trim() ||
          `Prepress revision v${(latestProof?.version || 1) + 1} uploaded`,
        updatedDesign: latestProof?.design || order.design,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || "Could not post revision");
      return;
    }
    setRevisionNote("");
    setNotice(`Posted Proof v${data.proof.version} for customer sign-off.`);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
        <div>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1 font-mono text-xs text-slate-text hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Production Console
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-bold text-ink">
              {order.orderNumber} · {order.jobTitle}
            </h1>
            <span className="rounded-xs bg-ink px-2.5 py-1 font-mono text-xs font-bold text-paper">
              {order.status}
            </span>
          </div>
          <p className="mt-1 font-mono text-xs text-slate-text">
            Output Dir: <strong className="text-ink">{order.outputFolderName}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={order.status}
            onChange={(e) =>
              handlePipelineChange(e.target.value as OrderPipelineStatus)
            }
            className="rounded-sm border border-hairline bg-surface px-3 py-2 font-mono text-xs font-bold text-ink"
          >
            {ORDER_PIPELINE_STAGES.map((st) => (
              <option key={st} value={st}>
                Stage: {st}
              </option>
            ))}
          </select>

          <a
            href={`/api/admin/orders/${order.id}/xero?format=csv`}
            className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-surface px-3 py-2 font-mono text-xs font-semibold text-ink hover:border-ink"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-accent" /> Xero CSV
          </a>
        </div>
      </div>

      {notice && (
        <div className="mt-4 rounded-sm border border-copper bg-copper-soft px-4 py-2.5 font-mono text-xs font-semibold text-ink">
          {notice}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left: Print Artwork & Variable Data Row Preview */}
        <div className="space-y-4 lg:col-span-6">
          <div className="checker-cut-bg flex flex-col items-center justify-center rounded-sm border border-hairline p-6">
            <div className="w-full max-w-[440px]">
              <ArtworkPreviewSvg
                product={product}
                widthMm={order.config.widthMm}
                heightMm={order.config.heightMm}
                design={order.design}
                rowData={activeRow}
                showTechnicalGuides={true}
              />
            </div>

            {parsedCsv.rows.length > 0 && (
              <div className="mt-4 flex items-center gap-3 rounded-sm border border-hairline bg-surface px-3 py-1.5 font-mono text-xs">
                <button
                  type="button"
                  onClick={() => setRowIdx((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span>
                  CSV Row {rowIdx + 1} / {parsedCsv.rows.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRowIdx((i) => Math.min(parsedCsv.rows.length - 1, i + 1))
                  }
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Post New Proof Revision */}
          <div className="rounded-sm border border-hairline bg-surface p-5">
            <h2 className="font-display text-base font-bold text-ink">
              Submit Revised Proof (v{(latestProof?.version || 1) + 1})
            </h2>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                placeholder="Revision note for customer (e.g. adjusted bleed & tracking)..."
                className="flex-1 rounded-sm border border-hairline bg-paper px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handlePostRevisedProof}
                className="inline-flex items-center gap-1.5 rounded-sm bg-ink px-3.5 py-2 font-mono text-xs font-bold text-paper hover:bg-accent"
              >
                <Upload className="h-3.5 w-3.5" /> Post Revision
              </button>
            </div>
          </div>
        </div>

        {/* Right: Approval-Gated Print File Engine & Xero Payload */}
        <div className="space-y-4 lg:col-span-6">
          <div className="rounded-sm border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <h2 className="font-display text-lg font-bold text-ink">
                Server-Side Print-File &amp; CSV Output
              </h2>
              {order.productionUnlocked ? (
                <span className="inline-flex items-center gap-1 rounded-xs bg-accent-soft px-2.5 py-1 font-mono text-[10px] font-bold text-accent">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  UNLOCKED (Proof v{order.approvedProofVersion})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-xs bg-copper-soft px-2.5 py-1 font-mono text-[10px] font-bold text-ink">
                  <Lock className="h-3.5 w-3.5 text-copper" />
                  LOCKED BY APPROVAL GATE
                </span>
              )}
            </div>

            {!order.productionUnlocked ? (
              <div className="mt-4 rounded-sm border border-copper bg-copper-soft p-4 text-xs text-ink">
                Production files cannot be generated or downloaded until the
                customer approves the active proof revision.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={handleGenerateBundle}
                    className="inline-flex items-center gap-1.5 rounded-sm bg-accent px-4 py-2.5 font-mono text-xs font-bold text-white hover:bg-accent-hover disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {generating
                      ? "Rendering Press PDF & 300 DPI PNG..."
                      : "Generate / Refresh Press Output"}
                  </button>

                  <a
                    href={`/api/admin/orders/${order.id}/production-files?format=zip`}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-ink bg-ink px-3.5 py-2.5 font-mono text-xs font-bold text-paper hover:bg-accent hover:border-accent"
                  >
                    <Download className="h-3.5 w-3.5" /> Download Full ZIP
                  </a>
                  <a
                    href={`/api/admin/orders/${order.id}/production-files?format=pdf`}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-paper px-3 py-2.5 font-mono text-xs font-semibold text-ink"
                  >
                    Master PDF
                  </a>
                  <a
                    href={`/api/admin/orders/${order.id}/production-files?format=png`}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-paper px-3 py-2.5 font-mono text-xs font-semibold text-ink"
                  >
                    300 DPI PNG
                  </a>
                </div>

                {generatedList.length > 0 && (
                  <div className="max-h-56 overflow-y-auto rounded-sm border border-hairline bg-paper p-3">
                    <p className="font-mono text-[10px] font-bold uppercase text-slate-text">
                      Generated Files ({generatedList.length})
                    </p>
                    <ul className="mt-2 space-y-1.5 font-mono text-[11px]">
                      {generatedList.map((f, idx) => (
                        <li
                          key={idx}
                          className="flex items-center justify-between gap-2 border-b border-hairline/50 pb-1"
                        >
                          <span className="truncate text-ink">{f.relativePath}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-slate-text">
                              {(f.sizeBytes / 1024).toFixed(1)} KB
                            </span>
                            {(f.fileType === "csv_row_pdf" ||
                              f.fileType === "csv_row_png") &&
                              f.rowIndex && (
                                <a
                                  href={`/api/admin/orders/${order.id}/production-files?format=${
                                    f.fileType === "csv_row_pdf" ? "pdf" : "png"
                                  }&row=${f.rowIndex}`}
                                  className="font-bold text-accent underline"
                                >
                                  Pull
                                </a>
                              )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Xero Accounting Payload */}
          <div className="rounded-sm border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase text-slate-text">
                <FileCode2 className="h-4 w-4 text-accent" /> Xero-Ready Accounting Record
              </span>
              <span className="font-mono text-[10px] uppercase text-accent font-bold">
                {order.xeroSyncStatus}
              </span>
            </div>
            <pre className="mt-3 max-h-48 overflow-auto rounded-sm bg-ink p-3 font-mono text-[10px] text-emerald-200">
              {JSON.stringify(order.xeroPayload, null, 2)}
            </pre>
          </div>

          {/* Audit Logs */}
          <div className="rounded-sm border border-hairline bg-surface p-5">
            <h3 className="font-mono text-xs font-bold uppercase text-slate-text">
              Proof Approval History
            </h3>
            <div className="mt-2 space-y-2 text-xs">
              {proofLogs.map((l) => (
                <div
                  key={l.id}
                  className="rounded-xs border border-hairline bg-paper p-2.5"
                >
                  <div className="flex justify-between font-mono text-[10px] text-slate-text">
                    <span className="font-bold text-ink uppercase">
                      v{l.version} · {l.action}
                    </span>
                    <span>{l.createdAt.slice(0, 16).replace("T", " ")}</span>
                  </div>
                  <p className="mt-0.5 text-ink">
                    {l.actorName} — {l.comment}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
