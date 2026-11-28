"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowLeftRight, Calculator, Sparkles } from "lucide-react";
import {
  calculatePrice,
  clampDimensions,
  formatGBP,
} from "@/lib/pricing/engine";
import type { Division, Product } from "@/lib/types/domain";

export function InstantCalculator({
  divisions,
  products,
}: {
  divisions: Division[];
  products: Product[];
}) {
  const [selectedProductId, setSelectedProductId] = useState(
    products[1]?.id || products[0]?.id || ""
  );

  const product = useMemo(
    () => products.find((p) => p.id === selectedProductId) || products[0],
    [products, selectedProductId]
  );

  const [widthMm, setWidthMm] = useState(product?.defaultWidthMm ?? 210);
  const [heightMm, setHeightMm] = useState(product?.defaultHeightMm ?? 150);
  const [materialId, setMaterialId] = useState(product?.materials[0]?.id ?? "");
  const [finishId, setFinishId] = useState(product?.finishes[0]?.id ?? "");
  const [quantity, setQuantity] = useState(100);

  function handleSelectProduct(nextProd: Product) {
    setSelectedProductId(nextProd.id);
    setWidthMm(nextProd.defaultWidthMm);
    setHeightMm(nextProd.defaultHeightMm);
    setMaterialId(nextProd.materials[0]?.id ?? "");
    setFinishId(nextProd.finishes[0]?.id ?? "");
    setQuantity(nextProd.volumeTiers[2]?.minQty ?? 50);
  }

  function swapOrientation() {
    if (!product) return;
    const clamped = clampDimensions(product, heightMm, widthMm);
    setWidthMm(clamped.widthMm);
    setHeightMm(clamped.heightMm);
  }

  const price = useMemo(() => {
    if (!product) return null;
    return calculatePrice(product, {
      widthMm,
      heightMm,
      materialId,
      finishId,
      quantity,
    });
  }, [product, widthMm, heightMm, materialId, finishId, quantity]);

  if (!product || !price) return null;

  const studioHref = `/studio/${product.slug}?w=${widthMm}&h=${heightMm}&m=${encodeURIComponent(
    materialId
  )}&f=${encodeURIComponent(finishId)}&q=${quantity}`;

  return (
    <section
      id="calculator"
      className="border-y border-hairline bg-surface/80 py-16 industrial-grid-bg"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 pb-8 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-accent">
              § 02 · Live Pricing Engine · Instant Calculation
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Instant price{" "}
              <span className="font-serif italic font-normal text-accent">
                calculator.
              </span>
            </h2>
          </div>
          <p className="max-w-md text-sm text-slate-text">
            No quote forms, no waiting. Dynamic millimeter sizing with automatic
            volume discounts and transparent VAT-inclusive totals.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Parameter Controls */}
          <div className="rounded-sm border border-hairline bg-paper p-5 sm:p-6 lg:col-span-7">
            {/* Division Tabs */}
            <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
              1. Select Print Division
            </label>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {divisions.map((d) => {
                const prod = products.find((p) => p.divisionSlug === d.slug);
                if (!prod) return null;
                const active = prod.id === product.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleSelectProduct(prod)}
                    className={`rounded-sm border px-3 py-2 text-left text-xs font-semibold transition ${
                      active
                        ? "border-accent bg-accent text-white shadow-xs"
                        : "border-hairline bg-surface text-ink hover:border-ink"
                    }`}
                  >
                    <span className="block font-mono text-[10px] opacity-75">
                      {d.code}
                    </span>
                    <span className="truncate block">{d.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Dimensions */}
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <label className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
                  2. Dynamic Size (mm)
                </label>
                <button
                  type="button"
                  onClick={swapOrientation}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-accent hover:underline"
                >
                  <ArrowLeftRight className="h-3 w-3" /> Swap W/H
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-4">
                <div className="rounded-sm border border-hairline bg-surface p-3">
                  <div className="flex justify-between font-mono text-[11px] text-slate-text">
                    <span>Width</span>
                    <span>
                      {product.minWidthMm}–{product.maxWidthMm}mm
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="number"
                      aria-label="Width in mm"
                      min={product.minWidthMm}
                      max={product.maxWidthMm}
                      value={widthMm}
                      onChange={(e) => setWidthMm(Number(e.target.value) || product.minWidthMm)}
                      onBlur={() =>
                        setWidthMm((v) =>
                          clampDimensions(product, v, heightMm).widthMm
                        )
                      }
                      className="w-full rounded-sm border border-hairline bg-paper px-2.5 py-1.5 font-mono text-sm font-bold tabular-nums text-ink focus:border-accent focus:outline-none"
                    />
                    <span className="font-mono text-xs text-slate-text">mm</span>
                  </div>
                </div>

                <div className="rounded-sm border border-hairline bg-surface p-3">
                  <div className="flex justify-between font-mono text-[11px] text-slate-text">
                    <span>Height</span>
                    <span>
                      {product.minHeightMm}–{product.maxHeightMm}mm
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="number"
                      aria-label="Height in mm"
                      min={product.minHeightMm}
                      max={product.maxHeightMm}
                      value={heightMm}
                      onChange={(e) => setHeightMm(Number(e.target.value) || product.minHeightMm)}
                      onBlur={() =>
                        setHeightMm((v) =>
                          clampDimensions(product, widthMm, v).heightMm
                        )
                      }
                      className="w-full rounded-sm border border-hairline bg-paper px-2.5 py-1.5 font-mono text-sm font-bold tabular-nums text-ink focus:border-accent focus:outline-none"
                    />
                    <span className="font-mono text-xs text-slate-text">mm</span>
                  </div>
                </div>
              </div>

              {/* Preset chips */}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {product.presetSizes.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setWidthMm(preset.widthMm);
                      setHeightMm(preset.heightMm);
                    }}
                    className={`rounded-sm border px-2.5 py-1 font-mono text-[11px] transition ${
                      widthMm === preset.widthMm && heightMm === preset.heightMm
                        ? "border-ink bg-ink text-paper"
                        : "border-hairline bg-surface text-slate-text hover:border-ink"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Material & Finish */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
                  3. Material Substrate
                </label>
                <select
                  aria-label="Material Substrate"
                  value={materialId}
                  onChange={(e) => setMaterialId(e.target.value)}
                  className="mt-2 w-full rounded-sm border border-hairline bg-surface px-3 py-2 text-sm font-medium text-ink focus:border-accent focus:outline-none"
                >
                  {product.materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.priceMultiplier}×)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
                  4. Production Finish
                </label>
                <select
                  aria-label="Production Finish"
                  value={finishId}
                  onChange={(e) => setFinishId(e.target.value)}
                  className="mt-2 w-full rounded-sm border border-hairline bg-surface px-3 py-2 text-sm font-medium text-ink focus:border-accent focus:outline-none"
                >
                  {product.finishes.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}{" "}
                      {f.addonPerUnit > 0 ? `(+${formatGBP(f.addonPerUnit)}/ea)` : "(Incl.)"}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quantity & Volume Tiers */}
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <label className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-text">
                  5. Quantity &amp; Automatic Volume Tiers
                </label>
                <span className="font-mono text-xs font-bold text-accent">
                  {price.discountPercent > 0
                    ? `-${price.discountPercent}% Volume Discount Active`
                    : "Standard Unit Rate"}
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-3">
                <input
                  type="number"
                  aria-label="Order quantity"
                  min={1}
                  max={50000}
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(Math.max(1, Math.min(50000, Number(e.target.value) || 1)))
                  }
                  className="w-28 rounded-sm border border-hairline bg-surface px-3 py-2 font-mono text-base font-bold tabular-nums text-ink focus:border-accent focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {product.volumeTiers.map((tier) => {
                    const active = price.discountPercent === tier.discountPercent && quantity >= tier.minQty;
                    return (
                      <button
                        key={tier.minQty}
                        type="button"
                        onClick={() => setQuantity(tier.minQty)}
                        className={`rounded-sm border px-2.5 py-1.5 font-mono text-[11px] tabular-nums transition ${
                          active
                            ? "border-accent bg-accent-soft font-bold text-accent"
                            : "border-hairline bg-surface text-slate-text hover:border-ink"
                        }`}
                      >
                        {tier.minQty}+{" "}
                        {tier.discountPercent > 0 ? `(-${tier.discountPercent}%)` : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Quote Output Card */}
          <div className="flex flex-col justify-between rounded-sm border border-ink bg-ink p-6 text-paper lg:col-span-5">
            <div>
              <div className="flex items-center justify-between border-b border-paper/15 pb-4">
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-copper" />
                  <span className="font-mono text-xs uppercase tracking-widest text-paper/70">
                    Instant Transactional Quote
                  </span>
                </div>
                <span className="rounded-sm bg-accent px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                  {product.dpiTarget} DPI · {product.bleedMm}mm Bleed
                </span>
              </div>

              <div className="mt-6 flex items-baseline justify-between">
                <div>
                  <span className="block font-mono text-[11px] uppercase tracking-wider text-paper/60">
                    Per-Unit Net
                  </span>
                  <span className="font-display text-4xl font-bold tabular-nums text-white">
                    {formatGBP(price.discountedUnitPrice)}
                  </span>
                  <span className="ml-1.5 font-mono text-xs text-paper/60">/ unit</span>
                </div>

                {price.discountPercent > 0 && (
                  <div className="text-right">
                    <span className="block font-mono text-xs line-through text-paper/45 tabular-nums">
                      {formatGBP(price.rawUnitPrice)}
                    </span>
                    <span className="font-mono text-xs font-bold text-copper">
                      Save {price.discountPercent}%
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-6 space-y-2.5 border-y border-paper/15 py-4 font-mono text-xs tabular-nums">
                <div className="flex justify-between text-paper/75">
                  <span>Configured Size</span>
                  <span className="text-white">
                    {widthMm} × {heightMm} mm ({price.areaSqCm} cm²)
                  </span>
                </div>
                <div className="flex justify-between text-paper/75">
                  <span>Net Subtotal ({quantity} units)</span>
                  <span className="text-white">{formatGBP(price.netSubtotal)}</span>
                </div>
                <div className="flex justify-between text-paper/75">
                  <span>UK VAT ({Math.round(price.vatRate * 100)}%)</span>
                  <span className="text-white">{formatGBP(price.vatAmount)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-paper/15 text-sm font-bold">
                  <span>Total (incl. VAT)</span>
                  <span className="text-lg text-copper">
                    {formatGBP(price.totalGross)}
                  </span>
                </div>
              </div>

              {price.nextTierHint && (
                <div className="mt-4 flex items-start gap-2 rounded-sm border border-paper/15 bg-paper/5 p-3 text-xs text-paper/85">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-copper" />
                  <span>
                    Add{" "}
                    <strong className="font-mono text-white">
                      {price.nextTierHint.unitsAway}
                    </strong>{" "}
                    more units to unlock the{" "}
                    <strong className="text-copper">
                      {price.nextTierHint.minQty}+ (-{price.nextTierHint.discountPercent}%)
                    </strong>{" "}
                    volume discount tier.
                  </span>
                </div>
              )}
            </div>

            <div className="mt-6 space-y-2.5">
              <Link
                href={studioHref}
                className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent px-5 py-3.5 text-sm font-bold text-white transition hover:bg-accent-hover"
              >
                Design Inside Print Area With These Specs
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="text-center font-mono text-[10px] uppercase tracking-wider text-paper/55">
                Includes real-time proof preview · CSV merge · Xero VAT invoice
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
