import type {
  DesignDocument,
  DesignElement,
  Product,
  ProductConfiguration,
  TextDesignElement,
} from "@/lib/types/domain";
import { getScaledCutouts } from "./constraints";
import { solveTextFitting } from "./fitting";

const PT_TO_MM = 0.352778;

function escapeXml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderTextElementSvg(
  el: TextDesignElement,
  rowData?: Record<string, string> | null
): string {
  const fit = solveTextFitting(el, rowData);
  const fontSizeMm = fit.computedFontSizePt * PT_TO_MM;
  const lineHeightMm = fit.lineHeightMm;
  const totalBlockH = fit.lines.length * lineHeightMm;
  const startY = el.yMm + Math.max(0, (el.heightMm - totalBlockH) / 2) + fontSizeMm * 0.85;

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
    ? ` transform="rotate(${el.rotationDeg} ${cx} ${cy})"`
    : "";

  const tspans = fit.lines
    .map(
      (line, idx) =>
        `<tspan x="${textX.toFixed(2)}" dy="${idx === 0 ? "0" : lineHeightMm.toFixed(2)}">${escapeXml(line)}</tspan>`
    )
    .join("");

  return `<text x="${textX.toFixed(2)}" y="${startY.toFixed(2)}" text-anchor="${anchor}" font-family="'${escapeXml(el.fontFamily)}', sans-serif" font-weight="${el.fontWeight}" font-style="${el.fontStyle}" font-size="${fontSizeMm.toFixed(3)}" letter-spacing="${fit.computedLetterSpacingEm}em" fill="${escapeXml(el.color)}" opacity="${el.opacity}"${transform}>${tspans}</text>`;
}

function renderElementSvg(
  el: DesignElement,
  rowData?: Record<string, string> | null
): string {
  const cx = el.xMm + el.widthMm / 2;
  const cy = el.yMm + el.heightMm / 2;
  const transform = el.rotationDeg
    ? ` transform="rotate(${el.rotationDeg} ${cx} ${cy})"`
    : "";

  if (el.type === "text") {
    return renderTextElementSvg(el, rowData);
  }

  if (el.type === "rect" || el.type === "badge") {
    const rx = el.cornerRadiusMm ?? (el.type === "badge" ? Math.min(el.widthMm, el.heightMm) / 2 : 0);
    const shape = `<rect x="${el.xMm.toFixed(2)}" y="${el.yMm.toFixed(2)}" width="${el.widthMm.toFixed(2)}" height="${el.heightMm.toFixed(2)}" rx="${rx}" fill="${escapeXml(el.fill)}" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidthMm}" opacity="${el.opacity}"${transform}/>`;
    if (el.type === "badge" && el.label) {
      const fs = Math.min(el.heightMm * 0.48, 5);
      return `${shape}<text x="${cx.toFixed(2)}" y="${(cy + fs * 0.35).toFixed(2)}" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-weight="700" font-size="${fs.toFixed(2)}" fill="${escapeXml(el.labelColor || "#FAF9F5")}"${transform}>${escapeXml(el.label)}</text>`;
    }
    return shape;
  }

  if (el.type === "circle") {
    return `<ellipse cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" rx="${(el.widthMm / 2).toFixed(2)}" ry="${(el.heightMm / 2).toFixed(2)}" fill="${escapeXml(el.fill)}" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidthMm}" opacity="${el.opacity}"${transform}/>`;
  }

  if (el.type === "image") {
    if (el.src && el.src.startsWith("data:image/")) {
      const preserve = el.fitMode === "cover" ? "xMidYMid slice" : "xMidYMid meet";
      return `<image href="${escapeXml(el.src)}" x="${el.xMm.toFixed(2)}" y="${el.yMm.toFixed(2)}" width="${el.widthMm.toFixed(2)}" height="${el.heightMm.toFixed(2)}" preserveAspectRatio="${preserve}" opacity="${el.opacity}"${transform}/>`;
    }
    return `<g${transform}><rect x="${el.xMm.toFixed(2)}" y="${el.yMm.toFixed(2)}" width="${el.widthMm.toFixed(2)}" height="${el.heightMm.toFixed(2)}" fill="#E3EDE9" stroke="#235347" stroke-width="0.4" stroke-dasharray="1.5 1"/><text x="${cx.toFixed(2)}" y="${cy.toFixed(2)}" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="3" fill="#235347">${escapeXml(el.fileName || "ASSET")}</text></g>`;
  }

  return "";
}

export interface BuildSvgOptions {
  product: Product;
  config: Pick<ProductConfiguration, "widthMm" | "heightMm">;
  design: DesignDocument;
  rowData?: Record<string, string> | null;
  includeBleed?: boolean;
  includeMarks?: boolean;
}

/**
 * Generates an exact physical-millimeter SVG representation of the artwork.
 * Shared geometry with @resvg/resvg-js 300 DPI PNG rasterizer and proof snapshots.
 */
export function buildDesignSvg({
  product,
  config,
  design,
  rowData,
  includeBleed = true,
  includeMarks = false,
}: BuildSvgOptions): string {
  const w = config.widthMm;
  const h = config.heightMm;
  const bleed = includeBleed ? product.bleedMm : 0;
  const totalW = w + bleed * 2;
  const totalH = h + bleed * 2;
  const cutouts = getScaledCutouts(product, w, h);

  const bgColor = design.backgroundColor || "#FAF9F5";
  const layers: string[] = [];

  // Background substrate extending across bleed zone
  layers.push(
    `<rect x="${-bleed}" y="${-bleed}" width="${totalW}" height="${totalH}" fill="${escapeXml(bgColor)}" />`
  );

  if (design.mode === "upload" && design.uploadedArtwork) {
    const art = design.uploadedArtwork;
    const inset = art.fitMode === "fill_bleed" ? -bleed : product.safeMarginMm;
    const boxW = w - inset * 2;
    const boxH = h - inset * 2;

    if (art.previewDataUrl && art.previewDataUrl.startsWith("data:image/")) {
      layers.push(
        `<image href="${escapeXml(art.previewDataUrl)}" x="${inset}" y="${inset}" width="${boxW}" height="${boxH}" preserveAspectRatio="xMidYMid meet" />`
      );
    } else {
      layers.push(
        `<rect x="${inset}" y="${inset}" width="${boxW}" height="${boxH}" fill="#ECE8DF" stroke="#235347" stroke-width="0.6" stroke-dasharray="2 1.5" />` +
          `<text x="${w / 2}" y="${h / 2 - 3}" text-anchor="middle" font-family="'Space Grotesk', sans-serif" font-weight="700" font-size="6" fill="#11141B">${escapeXml(art.fileType)} FINISHED ARTWORK</text>` +
          `<text x="${w / 2}" y="${h / 2 + 5}" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="3.6" fill="#4E5663">${escapeXml(art.fileName)}</text>`
      );
    }
  } else {
    for (const el of design.elements) {
      layers.push(renderElementSvg(el, rowData));
    }
  }

  if (includeMarks) {
    // Trim line
    layers.push(
      `<rect x="0" y="0" width="${w}" height="${h}" fill="none" stroke="#11141B" stroke-width="0.35" stroke-dasharray="2 1" />`
    );
    // Safe zone line
    const sm = product.safeMarginMm;
    layers.push(
      `<rect x="${sm}" y="${sm}" width="${Math.max(1, w - sm * 2)}" height="${Math.max(1, h - sm * 2)}" fill="none" stroke="#235347" stroke-width="0.3" stroke-dasharray="1.5 1.5" />`
    );
    // Cutouts
    for (const c of cutouts) {
      if (c.shape === "circle") {
        layers.push(
          `<circle cx="${(c.xMm + c.widthMm / 2).toFixed(2)}" cy="${(c.yMm + c.heightMm / 2).toFixed(2)}" r="${(c.widthMm / 2).toFixed(2)}" fill="#F4F1EA" stroke="#B87333" stroke-width="0.4" stroke-dasharray="1 1" />`
        );
      } else {
        layers.push(
          `<rect x="${c.xMm.toFixed(2)}" y="${c.yMm.toFixed(2)}" width="${c.widthMm.toFixed(2)}" height="${c.heightMm.toFixed(2)}" fill="#F4F1EA" stroke="#B87333" stroke-width="0.4" stroke-dasharray="1 1" />`
        );
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-bleed} ${-bleed} ${totalW} ${totalH}" width="${totalW}mm" height="${totalH}mm">${layers.join("")}</svg>`;
}
