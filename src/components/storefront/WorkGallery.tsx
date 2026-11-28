"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Layers } from "lucide-react";
import { ArtworkPreviewSvg } from "@/components/print/ArtworkPreviewSvg";
import { parseCsvData } from "@/lib/print/csv";
import type { Division, GalleryItem, Product, ProductTemplate } from "@/lib/types/domain";

export function WorkGallery({
  divisions,
  products,
  templates,
  items,
}: {
  divisions: Division[];
  products: Product[];
  templates: ProductTemplate[];
  items: GalleryItem[];
}) {
  const [activeDivision, setActiveDivision] = useState<string>("all");

  const filtered = useMemo(() => {
    if (activeDivision === "all") return items;
    return items.filter((item) => item.divisionSlug === activeDivision);
  }, [items, activeDivision]);

  return (
    <section id="gallery" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-accent">
            § 03 · Production Proof Archive · Real Print Work
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Work by{" "}
            <span className="font-serif italic font-normal text-accent">
              product family.
            </span>
          </h2>
        </div>
        <p className="max-w-md text-sm text-slate-text">
          Inspect completed press jobs across all six divisions — complete with
          exact substrate specs, tolerances, and live template previews.
        </p>
      </div>

      {/* Family filter pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveDivision("all")}
          className={`rounded-sm border px-3.5 py-1.5 font-mono text-xs font-semibold transition ${
            activeDivision === "all"
              ? "border-ink bg-ink text-paper"
              : "border-hairline bg-surface text-ink hover:border-ink"
          }`}
        >
          All 6 Divisions ({items.length})
        </button>
        {divisions.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setActiveDivision(d.slug)}
            className={`rounded-sm border px-3.5 py-1.5 font-mono text-xs font-semibold transition ${
              activeDivision === d.slug
                ? "border-accent bg-accent text-white"
                : "border-hairline bg-surface text-slate-text hover:border-ink hover:text-ink"
            }`}
          >
            {d.name}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const product = products.find((p) => p.slug === item.productSlug) || products[0];
          const template = templates.find((t) => t.productId === product?.id);
          const sampleRow = template?.sampleCsv
            ? parseCsvData(template.sampleCsv).rows[0] ?? null
            : null;
          const div = divisions.find((d) => d.slug === item.divisionSlug);

          return (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-sm border border-hairline bg-surface overflow-hidden transition hover:border-ink"
            >
              <div>
                <div className="checker-cut-bg flex items-center justify-center p-6 border-b border-hairline aspect-[16/11]">
                  {product && (
                    <div className="w-full max-w-[240px]">
                      <ArtworkPreviewSvg
                        product={product}
                        widthMm={item.widthMm}
                        heightMm={item.heightMm}
                        design={{
                          version: 1,
                          mode: "designer",
                          backgroundColor: item.backgroundColor,
                          elements: item.previewElements,
                        }}
                        rowData={sampleRow}
                        showTechnicalGuides={false}
                      />
                    </div>
                  )}
                </div>

                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-accent">
                      {div?.name || item.divisionSlug}
                    </span>
                    <span className="font-mono text-[10px] text-slate-text">
                      {item.clientLabel}
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-lg font-bold text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-text">
                    {item.specHighlight}
                  </p>

                  <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-hairline pt-3 font-mono text-[11px]">
                    <div>
                      <dt className="text-[10px] uppercase text-slate-text/75">
                        Dimensions
                      </dt>
                      <dd className="font-semibold text-ink">
                        {item.dimensionsLabel}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase text-slate-text/75">
                        Run Volume
                      </dt>
                      <dd className="font-semibold text-ink">
                        {item.quantityLabel}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[10px] uppercase text-slate-text/75">
                        Substrate &amp; Finish
                      </dt>
                      <dd className="font-semibold text-ink">
                        {item.materialLabel} · {item.finishLabel}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="border-t border-hairline bg-paper/60 px-5 py-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-text">
                  <Layers className="h-3.5 w-3.5 text-accent" /> Template Ready
                </span>
                <Link
                  href={`/studio/${item.productSlug}?w=${item.widthMm}&h=${item.heightMm}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-accent hover:underline"
                >
                  Configure Similar <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
