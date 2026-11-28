import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Bike,
  Hash,
  Scissors,
  Stamp,
  Tag,
} from "lucide-react";
import { calculatePrice, formatGBP } from "@/lib/pricing/engine";
import type { Division, Product } from "@/lib/types/domain";

function DivisionIcon({ slug }: { slug: string }) {
  switch (slug) {
    case "labels-stickers":
      return <Tag className="h-5 w-5" />;
    case "race-event-numbers":
      return <Hash className="h-5 w-5" />;
    case "mtb-boards":
      return <Bike className="h-5 w-5" />;
    case "stamps":
      return <Stamp className="h-5 w-5" />;
    case "trophies":
      return <Award className="h-5 w-5" />;
    case "laser-cut-work":
    default:
      return <Scissors className="h-5 w-5" />;
  }
}

export function DivisionHub({
  divisions,
  products,
}: {
  divisions: Division[];
  products: Product[];
}) {
  return (
    <section id="divisions" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-accent">
            § 01 · Product Hub · Equal-Weight Divisions
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Six print divisions,{" "}
            <span className="font-serif italic font-normal text-accent">
              parameter-driven.
            </span>
          </h2>
        </div>
        <p className="max-w-md text-sm text-slate-text">
          Zero catalogue bloat. Configure exact millimeter bounds, substrates,
          finishes, and volume quantities on one flexible product engine.
        </p>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {divisions.map((div) => {
          const product = products.find((p) => p.divisionSlug === div.slug);
          const samplePrice = product
            ? calculatePrice(product, {
                widthMm: product.defaultWidthMm,
                heightMm: product.defaultHeightMm,
                materialId: product.materials[0]?.id || "",
                finishId: product.finishes[0]?.id || "",
                quantity: 100,
              })
            : null;

          return (
            <Link
              key={div.id}
              href={product ? `/studio/${product.slug}` : `/divisions/${div.slug}`}
              className="group flex flex-col justify-between rounded-sm border border-hairline bg-surface p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-ink hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold tracking-widest text-slate-text">
                    {div.code}
                  </span>
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-sm text-white transition-transform duration-200 group-hover:scale-105"
                    style={{ backgroundColor: div.accentHex }}
                  >
                    <DivisionIcon slug={div.slug} />
                  </span>
                </div>

                <h3 className="mt-5 font-display text-xl font-bold text-ink group-hover:text-accent">
                  {div.name}
                </h3>
                <p className="mt-1.5 text-sm font-medium text-ink/85">
                  {div.tagline}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-text">
                  {div.description}
                </p>
              </div>

              <div className="mt-6 border-t border-hairline pt-4">
                {product && (
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums text-slate-text">
                    <div>
                      <span className="block text-[10px] uppercase text-slate-text/75">
                        Size Range
                      </span>
                      <span className="font-semibold text-ink">
                        {product.minWidthMm}–{product.maxWidthMm} mm
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-slate-text/75">
                        100+ Unit Rate
                      </span>
                      <span className="font-semibold text-accent">
                        {samplePrice ? formatGBP(samplePrice.discountedUnitPrice) : "—"} /ea
                      </span>
                    </div>
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between text-xs font-semibold text-ink">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-text">
                    {div.leadTimeDays}
                  </span>
                  <span className="inline-flex items-center gap-1 text-accent transition-transform group-hover:translate-x-1">
                    Configure &amp; Design <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
