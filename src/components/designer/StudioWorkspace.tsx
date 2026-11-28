"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Eye,
  FileSpreadsheet,
  FileUp,
  ImagePlus,
  Layers,
  Lock,
  Plus,
  ShieldCheck,
  Square,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import {
  calculatePrice,
  clampDimensions,
  formatGBP,
} from "@/lib/pricing/engine";
import {
  clampDesignDocument,
  clampElementToPrintArea,
  evaluatePreflight,
} from "@/lib/print/constraints";
import { parseCsvData } from "@/lib/print/csv";
import { extractPlaceholderKeys, solveTextFitting } from "@/lib/print/fitting";
import type {
  DesignDocument,
  DesignElement,
  Division,
  PrintFontFamily,
  Product,
  ProductConfiguration,
  ProductTemplate,
  TextDesignElement,
  UserProfile,
} from "@/lib/types/domain";
import { PrintDesignerCanvas } from "./PrintDesignerCanvas";

interface StudioWorkspaceProps {
  divisions: Division[];
  products: Product[];
  templates: ProductTemplate[];
  initialProduct: Product;
  initialWidthMm?: number;
  initialHeightMm?: number;
  initialMaterialId?: string;
  initialFinishId?: string;
  initialQuantity?: number;
  initialDesign?: DesignDocument | null;
  initialJobTitle?: string;
  currentUser: UserProfile | null;
}

const SWATCHES = [
  "#11141B",
  "#235347",
  "#B87333",
  "#FAF9F5",
  "#FFFFFF",
  "#1E4D5C",
  "#8A2E2E",
  "#D97706",
];

const FONTS: PrintFontFamily[] = [
  "Space Grotesk",
  "Inter",
  "JetBrains Mono",
  "Instrument Serif",
];

export function StudioWorkspace({
  divisions,
  products,
  templates,
  initialProduct,
  initialWidthMm,
  initialHeightMm,
  initialMaterialId,
  initialFinishId,
  initialQuantity,
  initialDesign,
  initialJobTitle,
  currentUser,
}: StudioWorkspaceProps) {
  const router = useRouter();
  const product = initialProduct;
  const prodTemplates = useMemo(
    () => templates.filter((t) => t.productId === product.id),
    [templates, product.id]
  );
  const defaultTemplate = prodTemplates[0] ?? null;

  const clampedInit = clampDimensions(
    product,
    initialWidthMm ?? defaultTemplate?.defaultWidthMm ?? product.defaultWidthMm,
    initialHeightMm ?? defaultTemplate?.defaultHeightMm ?? product.defaultHeightMm
  );

  const [widthMm, setWidthMm] = useState(clampedInit.widthMm);
  const [heightMm, setHeightMm] = useState(clampedInit.heightMm);
  const [materialId, setMaterialId] = useState(
    initialMaterialId && product.materials.some((m) => m.id === initialMaterialId)
      ? initialMaterialId
      : product.materials[0]?.id ?? ""
  );
  const [finishId, setFinishId] = useState(
    initialFinishId && product.finishes.some((f) => f.id === initialFinishId)
      ? initialFinishId
      : product.finishes[0]?.id ?? ""
  );
  const [quantity, setQuantity] = useState(initialQuantity ?? 100);
  const [jobTitle, setJobTitle] = useState(
    initialJobTitle || `${product.name} Run`
  );

  const [design, setDesign] = useState<DesignDocument>(() => {
    if (initialDesign) {
      return clampDesignDocument(
        initialDesign,
        product,
        clampedInit.widthMm,
        clampedInit.heightMm
      ).design;
    }
    const baseDoc: DesignDocument = {
      version: 1,
      mode: "designer",
      backgroundColor: defaultTemplate?.backgroundColor ?? "#FAF9F5",
      elements: defaultTemplate ? structuredClone(defaultTemplate.elements) : [],
      variableDataCsv: defaultTemplate?.sampleCsv || "",
      variableDataPreviewRow: 0,
    };
    return clampDesignDocument(
      baseDoc,
      product,
      clampedInit.widthMm,
      clampedInit.heightMm
    ).design;
  });

  const [selectedId, setSelectedId] = useState<string | null>(
    design.elements[0]?.id ?? null
  );
  const [activeToolTab, setActiveToolTab] = useState<
    "design" | "upload" | "csv" | "config"
  >("design");
  const [proofPreviewMode, setProofPreviewMode] = useState(false);
  const [constraintNotice, setConstraintNotice] = useState<string | null>(null);
  const [csvRowIdx, setCsvRowIdx] = useState(0);
  const [savingMsg, setSavingMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const config: ProductConfiguration = useMemo(() => {
    const mat =
      product.materials.find((m) => m.id === materialId) ?? product.materials[0];
    const fin =
      product.finishes.find((f) => f.id === finishId) ?? product.finishes[0];
    return {
      productId: product.id,
      productSlug: product.slug,
      divisionSlug: product.divisionSlug,
      widthMm,
      heightMm,
      orientation:
        widthMm > heightMm
          ? "landscape"
          : widthMm < heightMm
            ? "portrait"
            : "square",
      materialId: mat?.id || "",
      materialName: mat?.name || "",
      finishId: fin?.id || "",
      finishName: fin?.name || "",
      quantity,
    };
  }, [product, widthMm, heightMm, materialId, finishId, quantity]);

  const price = useMemo(
    () => calculatePrice(product, config),
    [product, config]
  );
  const preflight = useMemo(
    () => evaluatePreflight(product, config, design),
    [product, config, design]
  );

  const parsedCsv = useMemo(
    () => parseCsvData(design.variableDataCsv || ""),
    [design.variableDataCsv]
  );
  const activeRow =
    parsedCsv.rows.length > 0
      ? parsedCsv.rows[Math.min(csvRowIdx, parsedCsv.rows.length - 1)]
      : null;

  const placeholderKeys = useMemo(
    () => extractPlaceholderKeys(design.elements),
    [design.elements]
  );

  const selectedEl = useMemo(
    () => design.elements.find((e) => e.id === selectedId) ?? null,
    [design.elements, selectedId]
  );

  function applyDimensionChange(nextW: number, nextH: number) {
    const clamped = clampDimensions(product, nextW, nextH);
    setWidthMm(clamped.widthMm);
    setHeightMm(clamped.heightMm);
    setDesign((prev) => {
      const res = clampDesignDocument(
        prev,
        product,
        clamped.widthMm,
        clamped.heightMm
      );
      if (res.clampedCount > 0) {
        setConstraintNotice(
          `Resized canvas: ${res.clampedCount} layer(s) auto-clamped inside ${product.safeMarginMm}mm safe print zone.`
        );
      }
      return res.design;
    });
  }

  function updateElement(
    id: string,
    patch: Partial<DesignElement>
  ) {
    setDesign((prev) => {
      let notice: string | null = null;
      const nextElements = prev.elements.map((el) => {
        if (el.id !== id) return el;
        const merged = { ...el, ...patch } as DesignElement;
        const clamped = clampElementToPrintArea(
          merged,
          product,
          widthMm,
          heightMm
        );
        if (clamped.touchesCutout) {
          notice = `Cutout clearance warning: overlaps "${clamped.cutoutLabel}".`;
        } else if (clamped.wasClamped) {
          notice = `Print-area lock active: kept inside ${product.safeMarginMm}mm safe margin.`;
        }
        return clamped.element;
      });
      setConstraintNotice(notice);
      return { ...prev, elements: nextElements };
    });
  }

  function addElement(kind: "text" | "rect" | "circle" | "badge") {
    const sm = product.safeMarginMm;
    const baseW = Math.min(60, Math.max(20, widthMm - sm * 2 - 4));
    const id = `el-${Date.now().toString(36)}`;
    let newEl: DesignElement;

    if (kind === "text") {
      newEl = {
        id,
        type: "text",
        name: "Custom Text",
        xMm: sm + 4,
        yMm: Math.max(sm + 4, heightMm / 2 - 8),
        widthMm: baseW,
        heightMm: 14,
        rotationDeg: 0,
        opacity: 1,
        text: "CUSTOM TEXT",
        fontFamily: "Space Grotesk",
        fontWeight: 700,
        fontStyle: "normal",
        fontSizePt: 16,
        letterSpacingEm: 0.02,
        color: "#11141B",
        textAlign: "center",
        fitting: {
          shrinkToFit: true,
          minFontSizePt: 8,
          maxFontSizePt: 24,
          minTrackingEm: -0.04,
          maxTrackingEm: 0.12,
        },
      };
    } else if (kind === "circle") {
      newEl = {
        id,
        type: "circle",
        name: "Circle Crest",
        xMm: sm + 6,
        yMm: sm + 6,
        widthMm: 22,
        heightMm: 22,
        rotationDeg: 0,
        opacity: 1,
        fill: "#235347",
        stroke: "transparent",
        strokeWidthMm: 0,
      };
    } else if (kind === "badge") {
      newEl = {
        id,
        type: "badge",
        name: "Status Pill",
        xMm: sm + 6,
        yMm: sm + 6,
        widthMm: 36,
        heightMm: 11,
        rotationDeg: 0,
        opacity: 1,
        fill: "#B87333",
        stroke: "transparent",
        strokeWidthMm: 0,
        label: "PRO SERIES",
        labelColor: "#FAF9F5",
      };
    } else {
      newEl = {
        id,
        type: "rect",
        name: "Frame Block",
        xMm: sm + 4,
        yMm: sm + 4,
        widthMm: Math.min(48, widthMm - sm * 2),
        heightMm: 18,
        rotationDeg: 0,
        opacity: 1,
        fill: "#235347",
        stroke: "transparent",
        strokeWidthMm: 0,
        cornerRadiusMm: 2,
      };
    }

    const clamped = clampElementToPrintArea(newEl, product, widthMm, heightMm);
    setDesign((prev) => ({
      ...prev,
      mode: "designer",
      elements: [...prev.elements, clamped.element],
    }));
    setSelectedId(clamped.element.id);
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new window.Image();
      img.onload = () => {
        const sm = product.safeMarginMm;
        const maxW = Math.min(45, widthMm - sm * 2);
        const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
        const newImg: DesignElement = {
          id: `img-${Date.now().toString(36)}`,
          type: "image",
          name: file.name,
          xMm: sm + 4,
          yMm: sm + 4,
          widthMm: maxW,
          heightMm: Math.max(10, Math.min(heightMm - sm * 2, Number((maxW * ratio).toFixed(1)))),
          rotationDeg: 0,
          opacity: 1,
          src: dataUrl,
          fileName: file.name,
          naturalWidthPx: img.naturalWidth,
          naturalHeightPx: img.naturalHeight,
          fitMode: "contain",
        };
        const clamped = clampElementToPrintArea(
          newImg,
          product,
          widthMm,
          heightMm
        );
        setDesign((prev) => ({
          ...prev,
          mode: "designer",
          elements: [...prev.elements, clamped.element],
        }));
        setSelectedId(clamped.element.id);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleFinishedArtworkUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setConstraintNotice(null);

    try {
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      if (!["pdf", "svg", "ai", "png", "jpg", "jpeg"].includes(ext)) {
        setConstraintNotice("Accepted formats: PDF, SVG, AI, PNG.");
        setUploading(false);
        return;
      }

      // Inspect raster natural dimensions if PNG/JPG/SVG
      let natW = 0;
      let natH = 0;
      let localPreviewUrl: string | undefined;

      if (ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "svg") {
        localPreviewUrl = await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ""));
          r.readAsDataURL(file);
        });
        await new Promise<void>((resolve) => {
          const im = new window.Image();
          im.onload = () => {
            natW = im.naturalWidth;
            natH = im.naturalHeight;
            resolve();
          };
          im.onerror = () => resolve();
          im.src = localPreviewUrl!;
        });
      }

      if (currentUser) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("widthMm", String(widthMm));
        fd.append("naturalWidthPx", String(natW));
        fd.append("naturalHeightPx", String(natH));
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) {
          setConstraintNotice(data.error || "Upload failed");
          setUploading(false);
          return;
        }
        setDesign((prev) => ({
          ...prev,
          mode: "upload",
          uploadedArtwork: data.upload,
        }));
      } else {
        const estimatedDpi =
          natW > 0 ? Math.round((natW / widthMm) * 25.4) : 300;
        setDesign((prev) => ({
          ...prev,
          mode: "upload",
          uploadedArtwork: {
            fileName: file.name,
            fileType:
              ext === "pdf"
                ? "PDF"
                : ext === "svg"
                  ? "SVG"
                  : ext === "ai"
                    ? "AI"
                    : "PNG",
            mimeType: file.type || "application/octet-stream",
            fileSizeBytes: file.size,
            storagePath: `pending-auth/${file.name}`,
            previewDataUrl: localPreviewUrl,
            naturalWidthPx: natW || undefined,
            naturalHeightPx: natH || undefined,
            estimatedDpi,
            fitMode: "fit_safe",
          },
        }));
      }
      setConstraintNotice(`Finished artwork "${file.name}" attached inside print area.`);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function handleCsvFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result || "");
      setDesign((prev) => ({ ...prev, variableDataCsv: txt }));
      setCsvRowIdx(0);
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function loadTemplate(tpl: ProductTemplate) {
    const nextDims = clampDimensions(
      product,
      tpl.defaultWidthMm,
      tpl.defaultHeightMm
    );
    setWidthMm(nextDims.widthMm);
    setHeightMm(nextDims.heightMm);
    const nextDoc = clampDesignDocument(
      {
        version: 1,
        mode: "designer",
        backgroundColor: tpl.backgroundColor,
        elements: structuredClone(tpl.elements),
        variableDataCsv: tpl.sampleCsv ?? design.variableDataCsv,
        variableDataPreviewRow: 0,
      },
      product,
      nextDims.widthMm,
      nextDims.heightMm
    ).design;
    setDesign(nextDoc);
    setSelectedId(nextDoc.elements[0]?.id ?? null);
    setConstraintNotice(`Loaded template "${tpl.name}".`);
  }

  async function handleSaveDesign() {
    if (!currentUser) {
      sessionStorage.setItem(
        "dh_checkout_draft",
        JSON.stringify({ productId: product.id, jobTitle, config, design })
      );
      router.push(`/login?next=${encodeURIComponent(`/studio/${product.slug}`)}`);
      return;
    }

    setSavingMsg("Saving...");
    const res = await fetch("/api/designs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: jobTitle,
        productId: product.id,
        templateId: defaultTemplate?.id ?? null,
        config,
        design,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setSavingMsg(data.error || "Save failed");
      return;
    }
    setSavingMsg(`Saved (${data.design.preflightScore}/100)`);
    setTimeout(() => setSavingMsg(null), 4000);
  }

  function handleProceedToCheckout() {
    sessionStorage.setItem(
      "dh_checkout_draft",
      JSON.stringify({
        productId: product.id,
        jobTitle,
        config,
        design,
      })
    );
    router.push("/checkout");
  }

  const activeTextFit =
    selectedEl?.type === "text"
      ? solveTextFitting(selectedEl, activeRow)
      : null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Division Switcher & Job Title Header */}
      <div className="flex flex-col gap-4 border-b border-hairline pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            {divisions.map((div) => {
              const p = products.find((prod) => prod.divisionSlug === div.slug);
              if (!p) return null;
              const active = p.id === product.id;
              return (
                <button
                  key={div.id}
                  type="button"
                  onClick={() => router.push(`/studio/${p.slug}`)}
                  className={`rounded-sm border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                    active
                      ? "border-ink bg-ink text-paper"
                      : "border-hairline bg-surface text-slate-text hover:border-ink hover:text-ink"
                  }`}
                >
                  {div.code} · {div.name}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input
              type="text"
              aria-label="Job title"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="w-full rounded-sm border border-hairline bg-surface px-3 py-1.5 font-display text-lg font-bold text-ink focus:border-accent focus:outline-none sm:w-[380px]"
            />
            <span className="font-mono text-xs text-slate-text">
              {product.dpiTarget} DPI · {product.bleedMm}mm Bleed · {product.safeMarginMm}mm Safe Margin
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Preflight Score Pill */}
          <div
            className={`inline-flex items-center gap-2 rounded-sm border px-3 py-2 font-mono text-xs font-bold ${
              preflight.status === "READY"
                ? "border-accent/40 bg-accent-soft text-accent"
                : preflight.status === "WARNING"
                  ? "border-copper bg-copper-soft text-ink"
                  : "border-red-300 bg-red-50 text-red-700"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Preflight {preflight.score}/100 · {preflight.status}
          </div>

          <button
            type="button"
            onClick={() => setProofPreviewMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-2 text-xs font-semibold transition ${
              proofPreviewMode
                ? "border-ink bg-ink text-paper"
                : "border-hairline bg-surface text-ink hover:border-ink"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {proofPreviewMode ? "Exit Proof Preview" : "Real-Time Proof Preview"}
          </button>

          <button
            type="button"
            onClick={handleSaveDesign}
            className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
          >
            <BookmarkCheck className="h-3.5 w-3.5 text-accent" />
            {savingMsg || "Save Design"}
          </button>

          <button
            type="button"
            onClick={handleProceedToCheckout}
            className="inline-flex items-center gap-2 rounded-sm bg-accent px-4 py-2 text-xs font-bold text-white transition hover:bg-accent-hover"
          >
            Checkout · {formatGBP(price.totalGross)}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Main 3-Column Studio Grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Tools, Configurator, Upload & CSV Tabs */}
        <div className="space-y-4 lg:col-span-4 xl:col-span-3">
          {/* Mode Tabs */}
          <div className="grid grid-cols-4 rounded-sm border border-hairline bg-surface p-1 font-mono text-[11px] font-semibold">
            {[
              { id: "design" as const, label: "Design" },
              { id: "config" as const, label: "Size/Qty" },
              { id: "upload" as const, label: "Upload" },
              { id: "csv" as const, label: "CSV" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveToolTab(tab.id)}
                className={`rounded-xs py-1.5 transition ${
                  activeToolTab === tab.id
                    ? "bg-ink text-paper"
                    : "text-slate-text hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeToolTab === "design" && (
            <div className="space-y-4 rounded-sm border border-hairline bg-surface p-4">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
                  Add Constrained Elements
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => addElement("text")}
                    className="flex items-center gap-1.5 rounded-sm border border-hairline bg-paper px-2.5 py-2 text-xs font-semibold text-ink hover:border-accent"
                  >
                    <Type className="h-3.5 w-3.5 text-accent" /> + Text
                  </button>
                  <button
                    type="button"
                    onClick={() => addElement("rect")}
                    className="flex items-center gap-1.5 rounded-sm border border-hairline bg-paper px-2.5 py-2 text-xs font-semibold text-ink hover:border-accent"
                  >
                    <Square className="h-3.5 w-3.5 text-accent" /> + Block
                  </button>
                  <button
                    type="button"
                    onClick={() => addElement("circle")}
                    className="flex items-center gap-1.5 rounded-sm border border-hairline bg-paper px-2.5 py-2 text-xs font-semibold text-ink hover:border-accent"
                  >
                    <Circle className="h-3.5 w-3.5 text-accent" /> + Circle
                  </button>
                  <button
                    type="button"
                    onClick={() => addElement("badge")}
                    className="flex items-center gap-1.5 rounded-sm border border-hairline bg-paper px-2.5 py-2 text-xs font-semibold text-ink hover:border-accent"
                  >
                    <Plus className="h-3.5 w-3.5 text-accent" /> + Badge
                  </button>
                </div>

                <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-dashed border-accent/60 bg-accent-soft/50 px-3 py-2 text-xs font-semibold text-accent hover:bg-accent-soft">
                  <ImagePlus className="h-4 w-4" />
                  Upload Logo / Graphic (PNG/SVG)
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Background Substrate Color */}
              <div className="border-t border-hairline pt-3">
                <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
                  Canvas Background Fill
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        setDesign((prev) => ({
                          ...prev,
                          mode: "designer",
                          backgroundColor: hex,
                        }))
                      }
                      style={{ backgroundColor: hex }}
                      className={`h-6 w-6 rounded-xs border ${
                        design.backgroundColor === hex
                          ? "border-accent ring-2 ring-accent/40"
                          : "border-hairline"
                      }`}
                      aria-label={`Background ${hex}`}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom background color"
                    value={design.backgroundColor}
                    onChange={(e) =>
                      setDesign((prev) => ({
                        ...prev,
                        backgroundColor: e.target.value,
                      }))
                    }
                    className="h-6 w-8 cursor-pointer rounded-xs border border-hairline"
                  />
                </div>
              </div>

              {/* Templates */}
              {prodTemplates.length > 0 && (
                <div className="border-t border-hairline pt-3">
                  <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
                    Templates
                  </label>
                  <div className="mt-2 space-y-1.5">
                    {prodTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => loadTemplate(tpl)}
                        className="w-full rounded-sm border border-hairline bg-paper p-2.5 text-left transition hover:border-accent"
                      >
                        <span className="block text-xs font-bold text-ink">
                          {tpl.name}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-text">
                          {tpl.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Layer Stack */}
              <div className="border-t border-hairline pt-3">
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
                  <Layers className="h-3.5 w-3.5" /> Layers ({design.elements.length})
                </span>
                <div className="mt-2 max-h-48 space-y-1 overflow-y-auto">
                  {design.elements.map((el) => (
                    <button
                      key={el.id}
                      type="button"
                      onClick={() => {
                        setDesign((prev) => ({ ...prev, mode: "designer" }));
                        setSelectedId(el.id);
                      }}
                      className={`flex w-full items-center justify-between rounded-xs border px-2.5 py-1.5 text-left text-xs ${
                        el.id === selectedId
                          ? "border-accent bg-accent-soft font-semibold text-ink"
                          : "border-hairline bg-paper text-slate-text hover:text-ink"
                      }`}
                    >
                      <span className="truncate">{el.name}</span>
                      <span className="font-mono text-[10px] uppercase">
                        {el.type}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeToolTab === "config" && (
            <div className="space-y-4 rounded-sm border border-hairline bg-surface p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
                  Dynamic Size (mm)
                </span>
                <button
                  type="button"
                  onClick={() => applyDimensionChange(heightMm, widthMm)}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-accent hover:underline"
                >
                  <ArrowLeftRight className="h-3 w-3" /> Swap
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] text-slate-text">
                    Width ({product.minWidthMm}–{product.maxWidthMm}mm)
                  </label>
                  <input
                    type="number"
                    value={widthMm}
                    min={product.minWidthMm}
                    max={product.maxWidthMm}
                    onChange={(e) =>
                      applyDimensionChange(
                        Number(e.target.value) || product.minWidthMm,
                        heightMm
                      )
                    }
                    className="mt-1 w-full rounded-sm border border-hairline bg-paper px-2.5 py-1.5 font-mono text-sm font-bold text-ink"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-slate-text">
                    Height ({product.minHeightMm}–{product.maxHeightMm}mm)
                  </label>
                  <input
                    type="number"
                    value={heightMm}
                    min={product.minHeightMm}
                    max={product.maxHeightMm}
                    onChange={(e) =>
                      applyDimensionChange(
                        widthMm,
                        Number(e.target.value) || product.minHeightMm
                      )
                    }
                    className="mt-1 w-full rounded-sm border border-hairline bg-paper px-2.5 py-1.5 font-mono text-sm font-bold text-ink"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {product.presetSizes.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyDimensionChange(p.widthMm, p.heightMm)}
                    className="rounded-xs border border-hairline bg-paper px-2 py-1 font-mono text-[10px] text-ink hover:border-ink"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-text">
                  Material
                </label>
                <select
                  value={materialId}
                  onChange={(e) => setMaterialId(e.target.value)}
                  className="mt-1 w-full rounded-sm border border-hairline bg-paper px-2.5 py-2 text-xs font-medium text-ink"
                >
                  {product.materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.priceMultiplier}×)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-text">
                  Finish
                </label>
                <select
                  value={finishId}
                  onChange={(e) => setFinishId(e.target.value)}
                  className="mt-1 w-full rounded-sm border border-hairline bg-paper px-2.5 py-2 text-xs font-medium text-ink"
                >
                  {product.finishes.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-text">
                  Quantity ({price.discountPercent > 0 ? `-${price.discountPercent}% applied` : "Standard"})
                </label>
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="mt-1 w-full rounded-sm border border-hairline bg-paper px-2.5 py-1.5 font-mono text-sm font-bold text-ink"
                />
                <div className="mt-2 flex flex-wrap gap-1">
                  {product.volumeTiers.map((t) => (
                    <button
                      key={t.minQty}
                      type="button"
                      onClick={() => setQuantity(t.minQty)}
                      className="rounded-xs border border-hairline bg-paper px-2 py-0.5 font-mono text-[10px] hover:border-accent"
                    >
                      {t.minQty}+ (-{t.discountPercent}%)
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeToolTab === "upload" && (
            <div className="space-y-4 rounded-sm border border-hairline bg-surface p-4">
              <div className="flex items-center gap-2">
                <FileUp className="h-4 w-4 text-accent" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
                  Upload Finished Artwork
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-text">
                Skip the template editor and supply print-ready artwork in{" "}
                <strong className="text-ink">PDF, SVG, AI, or PNG</strong>.
              </p>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-sm border-2 border-dashed border-accent/50 bg-paper p-5 text-center hover:border-accent">
                <Upload className="h-6 w-6 text-accent" />
                <span className="mt-2 text-xs font-bold text-ink">
                  {uploading ? "Processing file..." : "Choose PDF / SVG / AI / PNG"}
                </span>
                <span className="mt-1 font-mono text-[10px] text-slate-text">
                  Max 12 MB · Placed inside safe/bleed box
                </span>
                <input
                  type="file"
                  accept=".pdf,.svg,.ai,.png,.jpg,.jpeg"
                  onChange={handleFinishedArtworkUpload}
                  className="hidden"
                />
              </label>

              {design.uploadedArtwork && (
                <div className="rounded-sm border border-accent/30 bg-accent-soft/50 p-3 text-xs">
                  <div className="flex items-center justify-between font-bold text-ink">
                    <span className="truncate">{design.uploadedArtwork.fileName}</span>
                    <span className="font-mono text-[10px] text-accent">
                      {design.uploadedArtwork.fileType}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-slate-text">
                    {(design.uploadedArtwork.fileSizeBytes / 1024).toFixed(1)} KB
                    {design.uploadedArtwork.estimatedDpi
                      ? ` · ~${design.uploadedArtwork.estimatedDpi} DPI`
                      : " · Vector"}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setDesign((prev) => ({
                          ...prev,
                          mode: "upload",
                          uploadedArtwork: prev.uploadedArtwork
                            ? { ...prev.uploadedArtwork, fitMode: "fit_safe" }
                            : null,
                        }))
                      }
                      className={`rounded-xs border px-2 py-1 font-mono text-[10px] font-semibold ${
                        design.uploadedArtwork.fitMode === "fit_safe"
                          ? "border-accent bg-accent text-white"
                          : "border-hairline bg-surface"
                      }`}
                    >
                      Fit Safe Zone
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDesign((prev) => ({
                          ...prev,
                          mode: "upload",
                          uploadedArtwork: prev.uploadedArtwork
                            ? { ...prev.uploadedArtwork, fitMode: "fill_bleed" }
                            : null,
                        }))
                      }
                      className={`rounded-xs border px-2 py-1 font-mono text-[10px] font-semibold ${
                        design.uploadedArtwork.fitMode === "fill_bleed"
                          ? "border-accent bg-accent text-white"
                          : "border-hairline bg-surface"
                      }`}
                    >
                      Fill Bleed Box
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDesign((prev) => ({ ...prev, mode: "designer" }))
                    }
                    className="mt-2 w-full text-center font-mono text-[10px] font-semibold text-slate-text underline"
                  >
                    Switch back to Studio Designer
                  </button>
                </div>
              )}
            </div>
          )}

          {activeToolTab === "csv" && (
            <div className="space-y-3 rounded-sm border border-hairline bg-surface p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-accent" /> CSV Merge
                </span>
                {defaultTemplate?.sampleCsv && (
                  <button
                    type="button"
                    onClick={() => {
                      setDesign((prev) => ({
                        ...prev,
                        mode: "designer",
                        variableDataCsv: defaultTemplate.sampleCsv,
                      }));
                      setCsvRowIdx(0);
                    }}
                    className="font-mono text-[10px] font-bold text-accent hover:underline"
                  >
                    Load Sample CSV
                  </button>
                )}
              </div>

              <p className="text-[11px] text-slate-text">
                Map CSV columns to{" "}
                <span className="font-mono text-ink">
                  {placeholderKeys.length > 0
                    ? placeholderKeys.map((k) => `{{${k}}}`).join(", ")
                    : "{{number}}, {{name}}"}
                </span>
                . Server generates 1 artwork file per row.
              </p>

              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-dashed border-hairline bg-paper px-3 py-2 text-xs font-semibold text-ink hover:border-accent">
                <Upload className="h-3.5 w-3.5 text-accent" /> Upload .CSV File
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="hidden"
                />
              </label>

              <textarea
                aria-label="CSV variable data"
                rows={5}
                value={design.variableDataCsv || ""}
                onChange={(e) => {
                  setDesign((prev) => ({
                    ...prev,
                    mode: "designer",
                    variableDataCsv: e.target.value,
                  }));
                  setCsvRowIdx(0);
                }}
                placeholder="number,name,category&#10;101,ALEX MERCER,ELITE"
                className="w-full rounded-sm border border-hairline bg-paper p-2 font-mono text-[11px] text-ink focus:border-accent focus:outline-none"
              />

              {parsedCsv.rows.length > 0 && (
                <div className="space-y-2 rounded-sm border border-accent/30 bg-accent-soft/40 p-2.5">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-bold text-accent">
                      {parsedCsv.rows.length} Merge Rows Ready
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCsvRowIdx((i) => Math.max(0, i - 1))}
                        className="rounded-xs border border-hairline bg-surface p-0.5"
                        aria-label="Previous CSV row"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-1">
                        {csvRowIdx + 1}/{parsedCsv.rows.length}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCsvRowIdx((i) =>
                            Math.min(parsedCsv.rows.length - 1, i + 1)
                          )
                        }
                        className="rounded-xs border border-hairline bg-surface p-0.5"
                        aria-label="Next CSV row"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {quantity !== parsedCsv.rows.length && (
                    <button
                      type="button"
                      onClick={() => setQuantity(parsedCsv.rows.length)}
                      className="w-full rounded-xs bg-ink px-2 py-1 font-mono text-[10px] font-semibold text-paper hover:bg-accent"
                    >
                      Sync Order Qty to {parsedCsv.rows.length} Rows
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Live Price Breakdown Card */}
          <div className="rounded-sm border border-ink bg-ink p-4 text-paper">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] uppercase text-paper/65">
                Live Unit Price
              </span>
              <span className="font-display text-2xl font-bold text-white tabular-nums">
                {formatGBP(price.discountedUnitPrice)}
              </span>
            </div>
            <div className="mt-2 space-y-1 border-t border-paper/15 pt-2 font-mono text-[11px] tabular-nums text-paper/80">
              <div className="flex justify-between">
                <span>Qty × {quantity}</span>
                <span>-{price.discountPercent}% vol. disc.</span>
              </div>
              <div className="flex justify-between">
                <span>Net Subtotal</span>
                <span>{formatGBP(price.netSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>VAT ({Math.round(price.vatRate * 100)}%)</span>
                <span>{formatGBP(price.vatAmount)}</span>
              </div>
              <div className="flex justify-between font-bold text-copper pt-1">
                <span>Total (incl. VAT)</span>
                <span>{formatGBP(price.totalGross)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* CENTER COLUMN: Interactive Safe-Zone Print Canvas */}
        <div className="space-y-3 lg:col-span-5 xl:col-span-6">
          {constraintNotice && (
            <div className="flex items-center gap-2 rounded-sm border border-copper bg-copper-soft px-3 py-2 font-mono text-xs text-ink">
              <Lock className="h-3.5 w-3.5 text-copper shrink-0" />
              <span>{constraintNotice}</span>
            </div>
          )}

          <PrintDesignerCanvas
            product={product}
            widthMm={widthMm}
            heightMm={heightMm}
            design={design}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onMoveOrResize={(id, patch) => updateElement(id, patch)}
            rowData={activeRow}
            proofPreviewMode={proofPreviewMode}
          />

          {/* Preflight Checklist Strip */}
          <div className="grid gap-2 sm:grid-cols-2">
            {preflight.checks.map((chk) => (
              <div
                key={chk.key}
                className="flex items-start gap-2 rounded-sm border border-hairline bg-surface p-2.5 text-xs"
              >
                {chk.passed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-accent shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 text-copper shrink-0" />
                )}
                <div>
                  <div className="flex items-center gap-2 font-semibold text-ink">
                    <span>{chk.label}</span>
                    <span className="font-mono text-[10px] text-slate-text">
                      {chk.points}/{chk.maxPoints}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-text">{chk.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: Element Inspector & Fitting Rules */}
        <div className="lg:col-span-3">
          <div className="rounded-sm border border-hairline bg-surface p-4">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
              Element &amp; Fitting Inspector
            </h3>

            {!selectedEl ? (
              <div className="mt-4 rounded-sm border border-dashed border-hairline bg-paper p-4 text-xs text-slate-text">
                Click any element on the canvas or in the Layers panel to edit its
                typography, color, rotation, coordinates, and shrink-to-fit bounds.
              </div>
            ) : (
              <div className="mt-4 space-y-3.5 text-xs">
                <div className="flex items-center justify-between border-b border-hairline pb-2">
                  <span className="font-bold text-ink truncate">
                    {selectedEl.name}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const clone: DesignElement = {
                          ...structuredClone(selectedEl),
                          id: `el-${Date.now().toString(36)}`,
                          name: `${selectedEl.name} Copy`,
                          xMm: selectedEl.xMm + 4,
                          yMm: selectedEl.yMm + 4,
                        };
                        const clamped = clampElementToPrintArea(
                          clone,
                          product,
                          widthMm,
                          heightMm
                        );
                        setDesign((prev) => ({
                          ...prev,
                          elements: [...prev.elements, clamped.element],
                        }));
                        setSelectedId(clamped.element.id);
                      }}
                      className="rounded-xs border border-hairline p-1 hover:border-ink"
                      title="Duplicate layer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDesign((prev) => ({
                          ...prev,
                          elements: prev.elements.filter(
                            (e) => e.id !== selectedEl.id
                          ),
                        }));
                        setSelectedId(null);
                      }}
                      className="rounded-xs border border-hairline p-1 text-red-700 hover:border-red-700"
                      title="Delete layer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Coordinates locked to safe margin */}
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                  <div>
                    <label className="text-[10px] text-slate-text">X (mm)</label>
                    <input
                      type="number"
                      step={0.5}
                      value={selectedEl.xMm}
                      onChange={(e) =>
                        updateElement(selectedEl.id, {
                          xMm: Number(e.target.value),
                        })
                      }
                      className="mt-0.5 w-full rounded-xs border border-hairline bg-paper px-2 py-1 text-ink"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-text">Y (mm)</label>
                    <input
                      type="number"
                      step={0.5}
                      value={selectedEl.yMm}
                      onChange={(e) =>
                        updateElement(selectedEl.id, {
                          yMm: Number(e.target.value),
                        })
                      }
                      className="mt-0.5 w-full rounded-xs border border-hairline bg-paper px-2 py-1 text-ink"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-text">Width (mm)</label>
                    <input
                      type="number"
                      step={0.5}
                      value={selectedEl.widthMm}
                      onChange={(e) =>
                        updateElement(selectedEl.id, {
                          widthMm: Number(e.target.value),
                        })
                      }
                      className="mt-0.5 w-full rounded-xs border border-hairline bg-paper px-2 py-1 text-ink"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-text">Height (mm)</label>
                    <input
                      type="number"
                      step={0.5}
                      value={selectedEl.heightMm}
                      onChange={(e) =>
                        updateElement(selectedEl.id, {
                          heightMm: Number(e.target.value),
                        })
                      }
                      className="mt-0.5 w-full rounded-xs border border-hairline bg-paper px-2 py-1 text-ink"
                    />
                  </div>
                </div>

                <div>
                  <label className="flex justify-between font-mono text-[10px] text-slate-text">
                    <span>Rotation</span>
                    <span>{selectedEl.rotationDeg}°</span>
                  </label>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    value={selectedEl.rotationDeg}
                    onChange={(e) =>
                      updateElement(selectedEl.id, {
                        rotationDeg: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full accent-accent"
                  />
                </div>

                {selectedEl.type === "text" && (
                  <>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-slate-text">
                        Text / CSV Placeholder
                      </label>
                      <input
                        type="text"
                        value={selectedEl.text}
                        onChange={(e) =>
                          updateElement(selectedEl.id, {
                            text: e.target.value,
                          } as Partial<TextDesignElement>)
                        }
                        className="mt-1 w-full rounded-xs border border-hairline bg-paper px-2.5 py-1.5 font-medium text-ink"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-mono text-[10px] text-slate-text">
                          Font Family
                        </label>
                        <select
                          value={selectedEl.fontFamily}
                          onChange={(e) =>
                            updateElement(selectedEl.id, {
                              fontFamily: e.target.value as PrintFontFamily,
                            } as Partial<TextDesignElement>)
                          }
                          className="mt-1 w-full rounded-xs border border-hairline bg-paper px-2 py-1 text-xs"
                        >
                          {FONTS.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] text-slate-text">
                          Target Font (pt)
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={150}
                          value={selectedEl.fontSizePt}
                          onChange={(e) =>
                            updateElement(selectedEl.id, {
                              fontSizePt: Number(e.target.value) || 12,
                            } as Partial<TextDesignElement>)
                          }
                          className="mt-1 w-full rounded-xs border border-hairline bg-paper px-2 py-1 font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                      {(["left", "center", "right"] as const).map((al) => (
                        <button
                          key={al}
                          type="button"
                          onClick={() =>
                            updateElement(selectedEl.id, {
                              textAlign: al,
                            } as Partial<TextDesignElement>)
                          }
                          className={`rounded-xs border py-1 font-mono text-[10px] uppercase ${
                            selectedEl.textAlign === al
                              ? "border-ink bg-ink text-paper"
                              : "border-hairline bg-paper text-slate-text"
                          }`}
                        >
                          {al}
                        </button>
                      ))}
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] text-slate-text">
                        Ink Color
                      </label>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() =>
                              updateElement(selectedEl.id, {
                                color: hex,
                              } as Partial<TextDesignElement>)
                            }
                            style={{ backgroundColor: hex }}
                            className={`h-5 w-5 rounded-xs border ${
                              selectedEl.color === hex
                                ? "border-accent ring-2 ring-accent/40"
                                : "border-hairline"
                            }`}
                          />
                        ))}
                        <input
                          type="color"
                          value={selectedEl.color}
                          onChange={(e) =>
                            updateElement(selectedEl.id, {
                              color: e.target.value,
                            } as Partial<TextDesignElement>)
                          }
                          className="h-5 w-7 cursor-pointer border border-hairline"
                        />
                      </div>
                    </div>

                    {/* Per-Placeholder Fitting Rules */}
                    <div className="rounded-sm border border-hairline bg-paper p-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold uppercase text-accent">
                          Placeholder Fitting Rules
                        </span>
                        <input
                          type="checkbox"
                          checked={selectedEl.fitting.shrinkToFit}
                          onChange={(e) =>
                            updateElement(selectedEl.id, {
                              fitting: {
                                ...selectedEl.fitting,
                                shrinkToFit: e.target.checked,
                              },
                            } as Partial<TextDesignElement>)
                          }
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
                        <div>
                          <label className="text-slate-text">Min pt</label>
                          <input
                            type="number"
                            value={selectedEl.fitting.minFontSizePt}
                            onChange={(e) =>
                              updateElement(selectedEl.id, {
                                fitting: {
                                  ...selectedEl.fitting,
                                  minFontSizePt: Number(e.target.value) || 6,
                                },
                              } as Partial<TextDesignElement>)
                            }
                            className="mt-0.5 w-full rounded-xs border border-hairline bg-surface px-1.5 py-1"
                          />
                        </div>
                        <div>
                          <label className="text-slate-text">Max pt</label>
                          <input
                            type="number"
                            value={selectedEl.fitting.maxFontSizePt}
                            onChange={(e) =>
                              updateElement(selectedEl.id, {
                                fitting: {
                                  ...selectedEl.fitting,
                                  maxFontSizePt: Number(e.target.value) || 48,
                                },
                              } as Partial<TextDesignElement>)
                            }
                            className="mt-0.5 w-full rounded-xs border border-hairline bg-surface px-1.5 py-1"
                          />
                        </div>
                      </div>
                      {activeTextFit && (
                        <p className="font-mono text-[10px] text-slate-text">
                          Solved: <strong className="text-ink">{activeTextFit.computedFontSizePt}pt</strong>{" "}
                          · Track <strong className="text-ink">{activeTextFit.computedLetterSpacingEm}em</strong>
                          {activeTextFit.wasFitted ? " (Auto-fitted)" : ""}
                        </p>
                      )}
                    </div>
                  </>
                )}

                {(selectedEl.type === "rect" ||
                  selectedEl.type === "circle" ||
                  selectedEl.type === "badge") && (
                  <div>
                    <label className="block font-mono text-[10px] text-slate-text">
                      Shape Fill Color
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            updateElement(selectedEl.id, { fill: hex })
                          }
                          style={{ backgroundColor: hex }}
                          className="h-5 w-5 rounded-xs border border-hairline"
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
