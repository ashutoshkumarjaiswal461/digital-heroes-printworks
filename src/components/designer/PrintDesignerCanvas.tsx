"use client";

import React, { useRef, useState } from "react";
import { getScaledCutouts } from "@/lib/print/constraints";
import { solveTextFitting } from "@/lib/print/fitting";
import type {
  DesignDocument,
  DesignElement,
  Product,
  TextDesignElement,
} from "@/lib/types/domain";

const PT_TO_MM = 0.352778;

interface PrintDesignerCanvasProps {
  product: Product;
  widthMm: number;
  heightMm: number;
  design: DesignDocument;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMoveOrResize: (
    id: string,
    patch: Partial<Pick<DesignElement, "xMm" | "yMm" | "widthMm" | "heightMm">>
  ) => void;
  rowData?: Record<string, string> | null;
  proofPreviewMode: boolean;
}

type DragMode =
  | {
      kind: "move";
      id: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
    }
  | {
      kind: "resize";
      id: string;
      startClientX: number;
      startClientY: number;
      origW: number;
      origH: number;
    }
  | null;

export function PrintDesignerCanvas({
  product,
  widthMm,
  heightMm,
  design,
  selectedId,
  onSelect,
  onMoveOrResize,
  rowData,
  proofPreviewMode,
}: PrintDesignerCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragMode>(null);

  const bleed = product.bleedMm;
  const sm = product.safeMarginMm;
  const totalW = widthMm + bleed * 2;
  const totalH = heightMm + bleed * 2;
  const cutouts = getScaledCutouts(product, widthMm, heightMm);

  function clientDeltaToMm(dxPx: number, dyPx: number): { dxMm: number; dyMm: number } {
    const svg = svgRef.current;
    if (!svg) return { dxMm: 0, dyMm: 0 };
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return { dxMm: 0, dyMm: 0 };
    return {
      dxMm: (dxPx / rect.width) * totalW,
      dyMm: (dyPx / rect.height) * totalH,
    };
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!drag) return;
    const { dxMm, dyMm } = clientDeltaToMm(
      e.clientX - drag.startClientX,
      e.clientY - drag.startClientY
    );
    if (drag.kind === "move") {
      onMoveOrResize(drag.id, {
        xMm: drag.origX + dxMm,
        yMm: drag.origY + dyMm,
      });
    } else if (drag.kind === "resize") {
      onMoveOrResize(drag.id, {
        widthMm: Math.max(8, drag.origW + dxMm),
        heightMm: Math.max(6, drag.origH + dyMm),
      });
    }
  }

  function handlePointerUp() {
    setDrag(null);
  }

  const selectedEl = design.elements.find((e) => e.id === selectedId) || null;

  return (
    <div className="relative flex flex-col items-center justify-center rounded-sm border border-hairline checker-cut-bg p-4 sm:p-8">
      {/* Physical dimension ruler badge */}
      <div className="mb-3 flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] text-slate-text">
        <span className="rounded-sm border border-hairline bg-surface px-2 py-0.5 font-semibold text-ink">
          Trim: {widthMm} × {heightMm} mm
        </span>
        <span className="rounded-sm border border-hairline bg-surface px-2 py-0.5">
          Bleed: {bleed} mm
        </span>
        <span className="rounded-sm border border-accent/40 bg-accent-soft px-2 py-0.5 text-accent font-semibold">
          Safe Print Area: {Math.max(0, widthMm - sm * 2)} ×{" "}
          {Math.max(0, heightMm - sm * 2)} mm
        </span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`${-bleed} ${-bleed} ${totalW} ${totalH}`}
        className="w-full max-w-[640px] max-h-[520px] select-none shadow-lg bg-white touch-none"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onClick={(e) => {
          if (e.target === svgRef.current) onSelect(null);
        }}
      >
        {/* Background extending into bleed */}
        <rect
          x={-bleed}
          y={-bleed}
          width={totalW}
          height={totalH}
          fill={design.backgroundColor || "#FAF9F5"}
          onClick={() => onSelect(null)}
        />

        {design.mode === "upload" && design.uploadedArtwork ? (
          (() => {
            const art = design.uploadedArtwork;
            const inset = art.fitMode === "fill_bleed" ? -bleed : sm;
            const boxW = widthMm - inset * 2;
            const boxH = heightMm - inset * 2;
            if (art.previewDataUrl) {
              return (
                <image
                  href={art.previewDataUrl}
                  x={inset}
                  y={inset}
                  width={boxW}
                  height={boxH}
                  preserveAspectRatio="xMidYMid meet"
                />
              );
            }
            return (
              <g>
                <rect
                  x={inset}
                  y={inset}
                  width={boxW}
                  height={boxH}
                  fill="#EAE5DA"
                  stroke="#235347"
                  strokeWidth={0.6}
                  strokeDasharray="2 1.5"
                />
                <text
                  x={widthMm / 2}
                  y={heightMm / 2 - 3}
                  textAnchor="middle"
                  fontFamily='"Space Grotesk", sans-serif'
                  fontWeight={700}
                  fontSize={6}
                  fill="#11141B"
                >
                  {art.fileType} FINISHED ARTWORK READY
                </text>
                <text
                  x={widthMm / 2}
                  y={heightMm / 2 + 5}
                  textAnchor="middle"
                  fontFamily='"JetBrains Mono", monospace'
                  fontSize={3.6}
                  fill="#4E5663"
                >
                  {art.fileName}
                </text>
              </g>
            );
          })()
        ) : (
          design.elements.map((el) => {
            const cx = el.xMm + el.widthMm / 2;
            const cy = el.yMm + el.heightMm / 2;
            const transform = el.rotationDeg
              ? `rotate(${el.rotationDeg} ${cx} ${cy})`
              : undefined;
            const isSelected = !proofPreviewMode && el.id === selectedId;

            const startMove = (e: React.PointerEvent) => {
              if (proofPreviewMode || design.mode !== "designer") return;
              e.stopPropagation();
              (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
              onSelect(el.id);
              setDrag({
                kind: "move",
                id: el.id,
                startClientX: e.clientX,
                startClientY: e.clientY,
                origX: el.xMm,
                origY: el.yMm,
              });
            };

            if (el.type === "text") {
              const txtEl = el as TextDesignElement;
              const fit = solveTextFitting(txtEl, rowData);
              const fontSizeMm = fit.computedFontSizePt * PT_TO_MM;
              const totalBlockH = fit.lines.length * fit.lineHeightMm;
              const startY =
                el.yMm +
                Math.max(0, (el.heightMm - totalBlockH) / 2) +
                fontSizeMm * 0.85;
              const anchor =
                txtEl.textAlign === "center"
                  ? "middle"
                  : txtEl.textAlign === "right"
                    ? "end"
                    : "start";
              const textX =
                txtEl.textAlign === "center"
                  ? el.xMm + el.widthMm / 2
                  : txtEl.textAlign === "right"
                    ? el.xMm + el.widthMm
                    : el.xMm;

              return (
                <g
                  key={el.id}
                  transform={transform}
                  onPointerDown={startMove}
                  className={proofPreviewMode ? "" : "cursor-move"}
                >
                  <rect
                    x={el.xMm}
                    y={el.yMm}
                    width={el.widthMm}
                    height={el.heightMm}
                    fill="transparent"
                    stroke={isSelected ? "#235347" : "transparent"}
                    strokeWidth={0.45}
                    strokeDasharray={isSelected ? "1.5 1" : undefined}
                  />
                  <text
                    x={textX}
                    y={startY}
                    textAnchor={anchor}
                    fontFamily={`"${txtEl.fontFamily}", sans-serif`}
                    fontWeight={txtEl.fontWeight}
                    fontStyle={txtEl.fontStyle}
                    fontSize={fontSizeMm}
                    letterSpacing={`${fit.computedLetterSpacingEm}em`}
                    fill={txtEl.color}
                    opacity={el.opacity}
                  >
                    {fit.lines.map((line, i) => (
                      <tspan
                        key={i}
                        x={textX}
                        dy={i === 0 ? 0 : fit.lineHeightMm}
                      >
                        {line}
                      </tspan>
                    ))}
                  </text>
                </g>
              );
            }

            if (el.type === "rect" || el.type === "badge") {
              const rx =
                el.cornerRadiusMm ??
                (el.type === "badge" ? Math.min(el.widthMm, el.heightMm) / 2 : 0);
              return (
                <g
                  key={el.id}
                  transform={transform}
                  opacity={el.opacity}
                  onPointerDown={startMove}
                  className={proofPreviewMode ? "" : "cursor-move"}
                >
                  <rect
                    x={el.xMm}
                    y={el.yMm}
                    width={el.widthMm}
                    height={el.heightMm}
                    rx={rx}
                    fill={el.fill}
                    stroke={el.stroke}
                    strokeWidth={el.strokeWidthMm}
                  />
                  {el.type === "badge" && el.label && (
                    <text
                      x={cx}
                      y={cy + Math.min(el.heightMm * 0.48, 5) * 0.35}
                      textAnchor="middle"
                      fontFamily='"JetBrains Mono", monospace'
                      fontWeight={700}
                      fontSize={Math.min(el.heightMm * 0.48, 5)}
                      fill={el.labelColor || "#FAF9F5"}
                    >
                      {el.label}
                    </text>
                  )}
                </g>
              );
            }

            if (el.type === "circle") {
              return (
                <ellipse
                  key={el.id}
                  cx={cx}
                  cy={cy}
                  rx={el.widthMm / 2}
                  ry={el.heightMm / 2}
                  fill={el.fill}
                  stroke={el.stroke}
                  strokeWidth={el.strokeWidthMm}
                  opacity={el.opacity}
                  transform={transform}
                  onPointerDown={startMove}
                  className={proofPreviewMode ? "" : "cursor-move"}
                />
              );
            }

            if (el.type === "image") {
              return (
                <g
                  key={el.id}
                  transform={transform}
                  onPointerDown={startMove}
                  className={proofPreviewMode ? "" : "cursor-move"}
                >
                  {el.src.startsWith("data:image/") ? (
                    <image
                      href={el.src}
                      x={el.xMm}
                      y={el.yMm}
                      width={el.widthMm}
                      height={el.heightMm}
                      preserveAspectRatio={
                        el.fitMode === "cover" ? "xMidYMid slice" : "xMidYMid meet"
                      }
                      opacity={el.opacity}
                    />
                  ) : (
                    <rect
                      x={el.xMm}
                      y={el.yMm}
                      width={el.widthMm}
                      height={el.heightMm}
                      fill="#E3EDE9"
                      stroke="#235347"
                      strokeWidth={0.5}
                    />
                  )}
                </g>
              );
            }
            return null;
          })
        )}

        {/* Hardware Cutouts */}
        {cutouts.map((c) =>
          c.shape === "circle" ? (
            <circle
              key={c.id}
              cx={c.xMm + c.widthMm / 2}
              cy={c.yMm + c.heightMm / 2}
              r={c.widthMm / 2}
              fill="#F4F1EA"
              stroke={proofPreviewMode ? "#CFC8BA" : "#B87333"}
              strokeWidth={0.55}
              strokeDasharray={proofPreviewMode ? undefined : "1.4 1"}
              pointerEvents="none"
            />
          ) : (
            <rect
              key={c.id}
              x={c.xMm}
              y={c.yMm}
              width={c.widthMm}
              height={c.heightMm}
              fill="#F4F1EA"
              stroke={proofPreviewMode ? "#CFC8BA" : "#B87333"}
              strokeWidth={0.55}
              strokeDasharray={proofPreviewMode ? undefined : "1.4 1"}
              pointerEvents="none"
            />
          )
        )}

        {/* Technical Guides (Bleed, Trim, Safe Print Area) */}
        {!proofPreviewMode && (
          <g pointerEvents="none">
            {bleed > 0 && (
              <path
                d={`M ${-bleed} ${-bleed} H ${widthMm + bleed} V ${heightMm + bleed} H ${-bleed} Z M 0 0 V ${heightMm} H ${widthMm} V 0 Z`}
                fill="rgba(185, 28, 28, 0.08)"
                fillRule="evenodd"
              />
            )}
            <rect
              x={0}
              y={0}
              width={widthMm}
              height={heightMm}
              fill="none"
              stroke="#11141B"
              strokeWidth={0.55}
              strokeDasharray="2.5 1.5"
            />
            <rect
              x={sm}
              y={sm}
              width={Math.max(2, widthMm - sm * 2)}
              height={Math.max(2, heightMm - sm * 2)}
              fill="none"
              stroke="#235347"
              strokeWidth={0.55}
              strokeDasharray="1.6 1.2"
            />
          </g>
        )}

        {/* Active selection frame & corner resize handle */}
        {!proofPreviewMode && selectedEl && design.mode === "designer" && (
          <g>
            <rect
              x={selectedEl.xMm}
              y={selectedEl.yMm}
              width={selectedEl.widthMm}
              height={selectedEl.heightMm}
              fill="none"
              stroke="#235347"
              strokeWidth={0.65}
              pointerEvents="none"
            />
            <rect
              x={selectedEl.xMm + selectedEl.widthMm - 2.2}
              y={selectedEl.yMm + selectedEl.heightMm - 2.2}
              width={4.4}
              height={4.4}
              fill="#235347"
              stroke="#FFFFFF"
              strokeWidth={0.5}
              className="cursor-nwse-resize"
              onPointerDown={(e) => {
                e.stopPropagation();
                (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
                setDrag({
                  kind: "resize",
                  id: selectedEl.id,
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  origW: selectedEl.widthMm,
                  origH: selectedEl.heightMm,
                });
              }}
            />
          </g>
        )}
      </svg>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-4 font-mono text-[10px] text-slate-text">
        {!proofPreviewMode ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 border border-dashed border-ink inline-block" />
              Trim Line (Final Cut)
            </span>
            <span className="inline-flex items-center gap-1.5 text-accent font-semibold">
              <span className="h-2.5 w-2.5 border border-dashed border-accent inline-block" />
              Safe Print Zone ({sm}mm inset)
            </span>
            {bleed > 0 && (
              <span className="inline-flex items-center gap-1.5 text-red-700">
                <span className="h-2.5 w-2.5 bg-red-500/20 border border-red-700/40 inline-block" />
                {bleed}mm Bleed
              </span>
            )}
            {cutouts.length > 0 && (
              <span className="inline-flex items-center gap-1.5 text-copper font-semibold">
                <span className="h-2.5 w-2.5 rounded-full border border-dashed border-copper inline-block" />
                Non-Print Cutouts ({cutouts.length})
              </span>
            )}
          </>
        ) : (
          <span className="text-accent font-semibold">
            PROOF PREVIEW MODE — Showing exact trimmed print output (guides hidden)
          </span>
        )}
      </div>
    </div>
  );
}
