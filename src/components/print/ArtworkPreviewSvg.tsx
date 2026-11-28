"use client";

import React from "react";
import { getScaledCutouts } from "@/lib/print/constraints";
import { solveTextFitting } from "@/lib/print/fitting";
import type {
  DesignDocument,
  DesignElement,
  Product,
  TextDesignElement,
} from "@/lib/types/domain";

const PT_TO_MM = 0.352778;

interface ArtworkPreviewSvgProps {
  product: Product;
  widthMm: number;
  heightMm: number;
  design: DesignDocument;
  rowData?: Record<string, string> | null;
  showTechnicalGuides?: boolean;
  className?: string;
}

function TextLayer({
  el,
  rowData,
}: {
  el: TextDesignElement;
  rowData?: Record<string, string> | null;
}) {
  const fit = solveTextFitting(el, rowData);
  const fontSizeMm = fit.computedFontSizePt * PT_TO_MM;
  const totalBlockH = fit.lines.length * fit.lineHeightMm;
  const startY =
    el.yMm + Math.max(0, (el.heightMm - totalBlockH) / 2) + fontSizeMm * 0.85;

  const anchor =
    el.textAlign === "center"
      ? "middle"
      : el.textAlign === "right"
        ? "end"
        : "start";
  const textX =
    el.textAlign === "center"
      ? el.xMm + el.widthMm / 2
      : el.textAlign === "right"
        ? el.xMm + el.widthMm
        : el.xMm;

  const cx = el.xMm + el.widthMm / 2;
  const cy = el.yMm + el.heightMm / 2;
  const transform = el.rotationDeg
    ? `rotate(${el.rotationDeg} ${cx} ${cy})`
    : undefined;

  return (
    <text
      x={textX}
      y={startY}
      textAnchor={anchor}
      fontFamily={`"${el.fontFamily}", sans-serif`}
      fontWeight={el.fontWeight}
      fontStyle={el.fontStyle}
      fontSize={fontSizeMm}
      letterSpacing={`${fit.computedLetterSpacingEm}em`}
      fill={el.color}
      opacity={el.opacity}
      transform={transform}
    >
      {fit.lines.map((line, i) => (
        <tspan key={i} x={textX} dy={i === 0 ? 0 : fit.lineHeightMm}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

function LayerShape({
  el,
  rowData,
}: {
  el: DesignElement;
  rowData?: Record<string, string> | null;
}) {
  const cx = el.xMm + el.widthMm / 2;
  const cy = el.yMm + el.heightMm / 2;
  const transform = el.rotationDeg
    ? `rotate(${el.rotationDeg} ${cx} ${cy})`
    : undefined;

  if (el.type === "text") {
    return <TextLayer el={el} rowData={rowData} />;
  }

  if (el.type === "rect" || el.type === "badge") {
    const rx =
      el.cornerRadiusMm ??
      (el.type === "badge" ? Math.min(el.widthMm, el.heightMm) / 2 : 0);
    return (
      <g transform={transform} opacity={el.opacity}>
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
        cx={cx}
        cy={cy}
        rx={el.widthMm / 2}
        ry={el.heightMm / 2}
        fill={el.fill}
        stroke={el.stroke}
        strokeWidth={el.strokeWidthMm}
        opacity={el.opacity}
        transform={transform}
      />
    );
  }

  if (el.type === "image") {
    if (el.src && el.src.startsWith("data:image/")) {
      return (
        <image
          href={el.src}
          x={el.xMm}
          y={el.yMm}
          width={el.widthMm}
          height={el.heightMm}
          preserveAspectRatio={el.fitMode === "cover" ? "xMidYMid slice" : "xMidYMid meet"}
          opacity={el.opacity}
          transform={transform}
        />
      );
    }
    return (
      <g transform={transform}>
        <rect
          x={el.xMm}
          y={el.yMm}
          width={el.widthMm}
          height={el.heightMm}
          fill="#E3EDE9"
          stroke="#235347"
          strokeWidth={0.4}
          strokeDasharray="1.5 1"
        />
        <text
          x={cx}
          y={cy}
          textAnchor="middle"
          fontFamily='"JetBrains Mono", monospace'
          fontSize={3}
          fill="#235347"
        >
          {el.fileName}
        </text>
      </g>
    );
  }

  return null;
}

export function ArtworkPreviewSvg({
  product,
  widthMm,
  heightMm,
  design,
  rowData,
  showTechnicalGuides = true,
  className = "",
}: ArtworkPreviewSvgProps) {
  const bleed = product.bleedMm;
  const totalW = widthMm + bleed * 2;
  const totalH = heightMm + bleed * 2;
  const sm = product.safeMarginMm;
  const cutouts = getScaledCutouts(product, widthMm, heightMm);

  return (
    <svg
      viewBox={`${-bleed} ${-bleed} ${totalW} ${totalH}`}
      className={`w-full h-auto select-none shadow-sm border border-hairline ${className}`}
      role="img"
      aria-label={`${product.name} preview ${widthMm}x${heightMm}mm`}
    >
      {/* Background including bleed */}
      <rect
        x={-bleed}
        y={-bleed}
        width={totalW}
        height={totalH}
        fill={design.backgroundColor || "#FAF9F5"}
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
                y={heightMm / 2 - 2}
                textAnchor="middle"
                fontFamily='"Space Grotesk", sans-serif'
                fontWeight={700}
                fontSize={5.5}
                fill="#11141B"
              >
                {art.fileType} ARTWORK ATTACHED
              </text>
              <text
                x={widthMm / 2}
                y={heightMm / 2 + 5}
                textAnchor="middle"
                fontFamily='"JetBrains Mono", monospace'
                fontSize={3.2}
                fill="#4E5663"
              >
                {art.fileName}
              </text>
            </g>
          );
        })()
      ) : (
        design.elements.map((el) => (
          <LayerShape key={el.id} el={el} rowData={rowData} />
        ))
      )}

      {/* Hardware Cutout Masks (always visible as physical holes/mounts) */}
      {cutouts.map((c) =>
        c.shape === "circle" ? (
          <circle
            key={c.id}
            cx={c.xMm + c.widthMm / 2}
            cy={c.yMm + c.heightMm / 2}
            r={c.widthMm / 2}
            fill="#F4F1EA"
            stroke={showTechnicalGuides ? "#B87333" : "#CFC8BA"}
            strokeWidth={0.45}
            strokeDasharray={showTechnicalGuides ? "1.2 1" : undefined}
          />
        ) : (
          <rect
            key={c.id}
            x={c.xMm}
            y={c.yMm}
            width={c.widthMm}
            height={c.heightMm}
            fill="#F4F1EA"
            stroke={showTechnicalGuides ? "#B87333" : "#CFC8BA"}
            strokeWidth={0.45}
            strokeDasharray={showTechnicalGuides ? "1.2 1" : undefined}
          />
        )
      )}

      {showTechnicalGuides && (
        <g pointerEvents="none">
          {/* Trim boundary */}
          <rect
            x={0}
            y={0}
            width={widthMm}
            height={heightMm}
            fill="none"
            stroke="#11141B"
            strokeWidth={0.45}
            strokeDasharray="2.2 1.2"
          />
          {/* Safe Print Zone */}
          <rect
            x={sm}
            y={sm}
            width={Math.max(2, widthMm - sm * 2)}
            height={Math.max(2, heightMm - sm * 2)}
            fill="none"
            stroke="#235347"
            strokeWidth={0.45}
            strokeDasharray="1.5 1.5"
          />
        </g>
      )}
    </svg>
  );
}
