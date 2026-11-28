import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import {
  PDFDocument,
  PDFImage,
  rgb,
  degrees,
  StandardFonts,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import type {
  DesignDocument,
  DesignElement,
  OrderRecord,
  PrintFontFamily,
  Product,
  ProductConfiguration,
} from "@/lib/types/domain";
import { getScaledCutouts } from "./constraints";
import { solveTextFitting } from "./fitting";

const MM_TO_PT = 2.83464567;

function hexToRgb(hex: string) {
  const clean = (hex || "#11141B").replace("#", "").trim();
  if (clean === "transparent" || clean === "none") return null;
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return rgb(0.07, 0.08, 0.11);
  return rgb(
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255
  );
}

function readFontBytes(fileName: string): Uint8Array | null {
  const p = path.join(/*turbopackIgnore: true*/ process.cwd(), "src", "assets", "fonts", fileName);
  if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
    return fs.readFileSync(/*turbopackIgnore: true*/ p);
  }
  return null;
}

interface FontRegistry {
  interRegular: PDFFont;
  interBold: PDFFont;
  spaceGroteskBold: PDFFont;
  jetbrainsRegular: PDFFont;
  jetbrainsBold: PDFFont;
  instrumentSerif: PDFFont;
}

async function loadFonts(pdfDoc: PDFDocument): Promise<FontRegistry> {
  pdfDoc.registerFontkit(fontkit);

  const loadOrFallback = async (
    fileName: string,
    fallback: StandardFonts
  ): Promise<PDFFont> => {
    const bytes = readFontBytes(fileName);
    if (bytes) {
      return pdfDoc.embedFont(bytes, { subset: true });
    }
    return pdfDoc.embedFont(fallback);
  };

  return {
    interRegular: await loadOrFallback(
      "Inter-400-normal.ttf",
      StandardFonts.Helvetica
    ),
    interBold: await loadOrFallback(
      "Inter-700-normal.ttf",
      StandardFonts.HelveticaBold
    ),
    spaceGroteskBold: await loadOrFallback(
      "SpaceGrotesk-700-normal.ttf",
      StandardFonts.HelveticaBold
    ),
    jetbrainsRegular: await loadOrFallback(
      "JetBrainsMono-400-normal.ttf",
      StandardFonts.Courier
    ),
    jetbrainsBold: await loadOrFallback(
      "JetBrainsMono-700-normal.ttf",
      StandardFonts.CourierBold
    ),
    instrumentSerif: await loadOrFallback(
      "InstrumentSerif-400-italic.ttf",
      StandardFonts.TimesRomanItalic
    ),
  };
}

function pickFont(
  registry: FontRegistry,
  family: PrintFontFamily,
  weight: 400 | 700
): PDFFont {
  switch (family) {
    case "Space Grotesk":
      return registry.spaceGroteskBold;
    case "JetBrains Mono":
      return weight === 700
        ? registry.jetbrainsBold
        : registry.jetbrainsRegular;
    case "Instrument Serif":
      return registry.instrumentSerif;
    case "Inter":
    default:
      return weight === 700 ? registry.interBold : registry.interRegular;
  }
}

async function embedDataUrlImage(
  pdfDoc: PDFDocument,
  dataUrl: string
): Promise<PDFImage | null> {
  try {
    const match = /^data:(image\/(?:png|jpeg|jpg));base64,(.+)$/i.exec(dataUrl);
    if (!match) return null;
    const bytes = Buffer.from(match[2], "base64");
    if (match[1].toLowerCase().includes("png")) {
      return await pdfDoc.embedPng(bytes);
    }
    return await pdfDoc.embedJpg(bytes);
  } catch {
    return null;
  }
}

function drawCropMarks(
  page: PDFPage,
  trimX: number,
  trimY: number,
  trimW: number,
  trimH: number,
  bleedPt: number,
  slugPt: number,
  font: PDFFont,
  slugLabel: string
) {
  const markOffset = bleedPt + 2 * MM_TO_PT;
  const markLen = Math.max(4 * MM_TO_PT, slugPt - markOffset - 1.5);
  const c = rgb(0.1, 0.1, 0.12);
  const stroke = 0.5;

  const corners = [
    { x: trimX, y: trimY, dx: -1, dy: -1 },
    { x: trimX + trimW, y: trimY, dx: 1, dy: -1 },
    { x: trimX, y: trimY + trimH, dx: -1, dy: 1 },
    { x: trimX + trimW, y: trimY + trimH, dx: 1, dy: 1 },
  ];

  for (const pt of corners) {
    page.drawLine({
      start: { x: pt.x + pt.dx * markOffset, y: pt.y },
      end: { x: pt.x + pt.dx * (markOffset + markLen), y: pt.y },
      thickness: stroke,
      color: c,
    });
    page.drawLine({
      start: { x: pt.x, y: pt.y + pt.dy * markOffset },
      end: { x: pt.x, y: pt.y + pt.dy * (markOffset + markLen) },
      thickness: stroke,
      color: c,
    });
  }

  page.drawText(slugLabel, {
    x: trimX,
    y: 4 * MM_TO_PT,
    size: 6.5,
    font,
    color: rgb(0.32, 0.35, 0.4),
  });
}

async function renderPageContent(
  pdfDoc: PDFDocument,
  page: PDFPage,
  fonts: FontRegistry,
  product: Product,
  config: ProductConfiguration,
  design: DesignDocument,
  slugLabel: string,
  rowData?: Record<string, string> | null
) {
  const slugMm = 10;
  const bleedMm = product.bleedMm;
  const trimW = config.widthMm * MM_TO_PT;
  const trimH = config.heightMm * MM_TO_PT;
  const bleedPt = bleedMm * MM_TO_PT;
  const slugPt = slugMm * MM_TO_PT;
  const trimX = slugPt + bleedPt;
  const trimY = slugPt + bleedPt;

  // Set official PDF prepress boxes
  page.setMediaBox(0, 0, trimW + (bleedPt + slugPt) * 2, trimH + (bleedPt + slugPt) * 2);
  page.setBleedBox(slugPt, slugPt, trimW + bleedPt * 2, trimH + bleedPt * 2);
  page.setTrimBox(trimX, trimY, trimW, trimH);

  // Full bleed background
  const bgRgb = hexToRgb(design.backgroundColor || "#FAF9F5") ?? rgb(0.98, 0.97, 0.96);
  page.drawRectangle({
    x: slugPt,
    y: slugPt,
    width: trimW + bleedPt * 2,
    height: trimH + bleedPt * 2,
    color: bgRgb,
  });

  if (design.mode === "upload" && design.uploadedArtwork) {
    const art = design.uploadedArtwork;
    const insetMm = art.fitMode === "fill_bleed" ? -bleedMm : product.safeMarginMm;
    const boxX = trimX + insetMm * MM_TO_PT;
    const boxY = trimY + insetMm * MM_TO_PT;
    const boxW = trimW - insetMm * 2 * MM_TO_PT;
    const boxH = trimH - insetMm * 2 * MM_TO_PT;

    if (art.previewDataUrl) {
      const embeddedImg = await embedDataUrlImage(pdfDoc, art.previewDataUrl);
      if (embeddedImg) {
        const dims = embeddedImg.scaleToFit(boxW, boxH);
        page.drawImage(embeddedImg, {
          x: boxX + (boxW - dims.width) / 2,
          y: boxY + (boxH - dims.height) / 2,
          width: dims.width,
          height: dims.height,
        });
      }
    } else {
      page.drawRectangle({
        x: boxX,
        y: boxY,
        width: boxW,
        height: boxH,
        borderColor: rgb(0.14, 0.33, 0.28),
        borderWidth: 1,
      });
      page.drawText(`${art.fileType} UPLOADED ARTWORK: ${art.fileName}`, {
        x: boxX + 10,
        y: boxY + boxH / 2,
        size: 10,
        font: fonts.jetbrainsBold,
        color: rgb(0.1, 0.12, 0.15),
      });
    }
  } else {
    for (const el of design.elements) {
      await drawDesignElement(pdfDoc, page, fonts, el, trimX, trimY, trimH, rowData);
    }
  }

  // Cutout technical drill paths (die-line)
  const cutouts = getScaledCutouts(product, config.widthMm, config.heightMm);
  for (const c of cutouts) {
    const cx = trimX + (c.xMm + c.widthMm / 2) * MM_TO_PT;
    const cy = trimY + trimH - (c.yMm + c.heightMm / 2) * MM_TO_PT;
    if (c.shape === "circle") {
      page.drawCircle({
        x: cx,
        y: cy,
        size: (c.widthMm / 2) * MM_TO_PT,
        borderColor: rgb(0.72, 0.45, 0.2),
        borderWidth: 0.6,
      });
    } else {
      page.drawRectangle({
        x: trimX + c.xMm * MM_TO_PT,
        y: trimY + trimH - (c.yMm + c.heightMm) * MM_TO_PT,
        width: c.widthMm * MM_TO_PT,
        height: c.heightMm * MM_TO_PT,
        borderColor: rgb(0.72, 0.45, 0.2),
        borderWidth: 0.6,
      });
    }
  }

  drawCropMarks(
    page,
    trimX,
    trimY,
    trimW,
    trimH,
    bleedPt,
    slugPt,
    fonts.jetbrainsRegular,
    slugLabel
  );
}

async function drawDesignElement(
  pdfDoc: PDFDocument,
  page: PDFPage,
  fonts: FontRegistry,
  el: DesignElement,
  trimX: number,
  trimY: number,
  trimH: number,
  rowData?: Record<string, string> | null
) {
  const xPt = trimX + el.xMm * MM_TO_PT;
  const wPt = el.widthMm * MM_TO_PT;
  const hPt = el.heightMm * MM_TO_PT;
  // PDF y-axis originates bottom-left
  const yPt = trimY + trimH - (el.yMm + el.heightMm) * MM_TO_PT;
  const rotate = el.rotationDeg ? degrees(-el.rotationDeg) : undefined;

  if (el.type === "rect" || el.type === "badge") {
    const fillRgb = hexToRgb(el.fill);
    const strokeRgb = hexToRgb(el.stroke);
    page.drawRectangle({
      x: xPt,
      y: yPt,
      width: wPt,
      height: hPt,
      color: fillRgb ?? undefined,
      borderColor: strokeRgb ?? undefined,
      borderWidth: el.strokeWidthMm * MM_TO_PT,
      opacity: el.opacity,
      rotate,
    });
    if (el.type === "badge" && el.label) {
      const fs = Math.min(el.heightMm * 0.48 * MM_TO_PT, 12);
      const textW = fonts.jetbrainsBold.widthOfTextAtSize(el.label, fs);
      page.drawText(el.label, {
        x: xPt + (wPt - textW) / 2,
        y: yPt + (hPt - fs) / 2 + 1,
        size: fs,
        font: fonts.jetbrainsBold,
        color: hexToRgb(el.labelColor || "#FAF9F5") ?? rgb(1, 1, 1),
      });
    }
    return;
  }

  if (el.type === "circle") {
    const fillRgb = hexToRgb(el.fill);
    const strokeRgb = hexToRgb(el.stroke);
    page.drawEllipse({
      x: xPt + wPt / 2,
      y: yPt + hPt / 2,
      xScale: wPt / 2,
      yScale: hPt / 2,
      color: fillRgb ?? undefined,
      borderColor: strokeRgb ?? undefined,
      borderWidth: el.strokeWidthMm * MM_TO_PT,
      opacity: el.opacity,
    });
    return;
  }

  if (el.type === "image" && el.src) {
    const img = await embedDataUrlImage(pdfDoc, el.src);
    if (img) {
      const scaled = img.scaleToFit(wPt, hPt);
      page.drawImage(img, {
        x: xPt + (wPt - scaled.width) / 2,
        y: yPt + (hPt - scaled.height) / 2,
        width: scaled.width,
        height: scaled.height,
        opacity: el.opacity,
        rotate,
      });
    }
    return;
  }

  if (el.type === "text") {
    const fit = solveTextFitting(el, rowData);
    const font = pickFont(fonts, el.fontFamily, el.fontWeight);
    const fontSize = fit.computedFontSizePt;
    const lineHeightPt = fit.lineHeightMm * MM_TO_PT;
    const totalBlockH = fit.lines.length * lineHeightPt;
    const colorRgb = hexToRgb(el.color) ?? rgb(0.07, 0.08, 0.11);

    let cursorY =
      yPt + hPt - Math.max(0, (hPt - totalBlockH) / 2) - fontSize * 0.85;

    for (const line of fit.lines) {
      const textWidth = font.widthOfTextAtSize(line, fontSize);
      let lineX = xPt;
      if (el.textAlign === "center") {
        lineX = xPt + (wPt - textWidth) / 2;
      } else if (el.textAlign === "right") {
        lineX = xPt + wPt - textWidth;
      }
      page.drawText(line, {
        x: lineX,
        y: cursorY,
        size: fontSize,
        font,
        color: colorRgb,
        opacity: el.opacity,
        rotate,
      });
      cursorY -= lineHeightPt;
    }
  }
}

export async function generatePrintPdfBuffer(params: {
  order: OrderRecord;
  product: Product;
  rows?: Record<string, string>[];
}): Promise<Buffer> {
  const { order, product, rows } = params;
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${order.orderNumber} — ${order.jobTitle}`);
  pdfDoc.setCreator("Digital Heroes Printworks Prepress Engine");
  pdfDoc.setProducer("pdf-lib + @digital-heroes/print-engine");

  const fonts = await loadFonts(pdfDoc);
  const slugMm = 10;
  const totalW = (order.config.widthMm + (product.bleedMm + slugMm) * 2) * MM_TO_PT;
  const totalH = (order.config.heightMm + (product.bleedMm + slugMm) * 2) * MM_TO_PT;

  const targetRows = rows && rows.length > 0 ? rows : [null];

  for (let idx = 0; idx < targetRows.length; idx++) {
    const row = targetRows[idx];
    const page = pdfDoc.addPage([totalW, totalH]);
    const rowTag = row ? ` | ROW ${idx + 1}/${targetRows.length}` : "";
    const slugLabel = `${order.orderNumber} | ${order.divisionSlug.toUpperCase()} | ${order.config.widthMm}x${order.config.heightMm}MM | ${product.bleedMm}MM BLEED | ${product.dpiTarget}DPI | PROOF v${order.approvedProofVersion ?? order.latestProofVersion}${rowTag}`;
    await renderPageContent(
      pdfDoc,
      page,
      fonts,
      product,
      order.config,
      order.design,
      slugLabel,
      row
    );
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
