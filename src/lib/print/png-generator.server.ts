import fs from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import type {
  DesignDocument,
  Product,
  ProductConfiguration,
} from "@/lib/types/domain";
import { buildDesignSvg } from "./svg-builder";

const FONT_FILE_NAMES = [
  "Inter-400-normal.ttf",
  "Inter-700-normal.ttf",
  "SpaceGrotesk-700-normal.ttf",
  "JetBrainsMono-400-normal.ttf",
  "JetBrainsMono-700-normal.ttf",
  "InstrumentSerif-400-italic.ttf",
];

function collectFontFiles(): string[] {
  const base = path.join(/*turbopackIgnore: true*/ process.cwd(), "src", "assets", "fonts");
  const result: string[] = [];
  for (const name of FONT_FILE_NAMES) {
    const p = path.join(/*turbopackIgnore: true*/ base, name);
    if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
      result.push(p);
    }
  }
  return result;
}

export function computeTargetPngWidthPx(
  widthMm: number,
  heightMm: number,
  bleedMm: number,
  dpiTarget: number
): { widthPx: number; effectiveDpi: number } {
  const totalWMm = widthMm + bleedMm * 2;
  const totalHMm = heightMm + bleedMm * 2;
  const rawW = Math.round((totalWMm / 25.4) * dpiTarget);
  const rawH = Math.round((totalHMm / 25.4) * dpiTarget);

  // Guard serverless memory for oversized laser signage while preserving true 300 DPI for standard items
  const maxDimensionPx = 4200;
  if (rawW <= maxDimensionPx && rawH <= maxDimensionPx) {
    return { widthPx: Math.max(300, rawW), effectiveDpi: dpiTarget };
  }
  const scale = maxDimensionPx / Math.max(rawW, rawH);
  return {
    widthPx: Math.max(300, Math.round(rawW * scale)),
    effectiveDpi: Math.round(dpiTarget * scale),
  };
}

export function generatePrintPngBuffer(params: {
  product: Product;
  config: Pick<ProductConfiguration, "widthMm" | "heightMm">;
  design: DesignDocument;
  rowData?: Record<string, string> | null;
  includeMarks?: boolean;
}): { buffer: Buffer; effectiveDpi: number } {
  const { product, config, design, rowData, includeMarks = false } = params;
  const svg = buildDesignSvg({
    product,
    config,
    design,
    rowData,
    includeBleed: true,
    includeMarks,
  });

  const { widthPx, effectiveDpi } = computeTargetPngWidthPx(
    config.widthMm,
    config.heightMm,
    product.bleedMm,
    product.dpiTarget
  );

  const fontFiles = collectFontFiles();
  const resvg = new Resvg(svg, {
    font: {
      fontFiles,
      loadSystemFonts: false,
    },
    fitTo: {
      mode: "width",
      value: widthPx,
    },
  });

  const rendered = resvg.render();
  return {
    buffer: rendered.asPng(),
    effectiveDpi,
  };
}
