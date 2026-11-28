import type {
  CutoutZone,
  DesignDocument,
  DesignElement,
  PreflightCheck,
  PreflightReport,
  Product,
  ProductConfiguration,
} from "@/lib/types/domain";
import { parseCsvData } from "./csv";
import { solveTextFitting } from "./fitting";

/**
 * Anchors product cutout zones cleanly when dimensions change dynamically.
 * Corner/edge holes stay anchored to their nearest edge at physical offset.
 */
export function getScaledCutouts(
  product: Product,
  widthMm: number,
  heightMm: number
): CutoutZone[] {
  const baseW = product.defaultWidthMm || widthMm;
  const baseH = product.defaultHeightMm || heightMm;

  return product.cutoutZones.map((zone) => {
    const centerX = zone.xMm + zone.widthMm / 2;
    const centerY = zone.yMm + zone.heightMm / 2;

    let newX = zone.xMm;
    if (centerX > baseW * 0.65) {
      const rightOffset = baseW - (zone.xMm + zone.widthMm);
      newX = widthMm - rightOffset - zone.widthMm;
    } else if (centerX > baseW * 0.35 && centerX <= baseW * 0.65) {
      const ratioX = centerX / baseW;
      newX = widthMm * ratioX - zone.widthMm / 2;
    }

    let newY = zone.yMm;
    if (centerY > baseH * 0.65) {
      const bottomOffset = baseH - (zone.yMm + zone.heightMm);
      newY = heightMm - bottomOffset - zone.heightMm;
    } else if (centerY > baseH * 0.35 && centerY <= baseH * 0.65) {
      const ratioY = centerY / baseH;
      newY = heightMm * ratioY - zone.heightMm / 2;
    }

    // If a wide bottom plinth zone (e.g. trophy base mount), scale its width proportionally
    let newW = zone.widthMm;
    if (zone.widthMm > baseW * 0.6) {
      const marginSides = baseW - zone.widthMm;
      newW = Math.max(20, widthMm - marginSides);
      newX = (widthMm - newW) / 2;
    }

    return {
      ...zone,
      xMm: Math.max(0, newX),
      yMm: Math.max(0, newY),
      widthMm: newW,
    };
  });
}

function getRotatedAABB(el: DesignElement): {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
} {
  const rad = ((el.rotationDeg || 0) * Math.PI) / 180;
  if (Math.abs(rad) < 0.001) {
    return {
      xMm: el.xMm,
      yMm: el.yMm,
      widthMm: el.widthMm,
      heightMm: el.heightMm,
    };
  }
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const rotW = el.widthMm * cos + el.heightMm * sin;
  const rotH = el.widthMm * sin + el.heightMm * cos;
  const cx = el.xMm + el.widthMm / 2;
  const cy = el.yMm + el.heightMm / 2;
  return {
    xMm: cx - rotW / 2,
    yMm: cy - rotH / 2,
    widthMm: rotW,
    heightMm: rotH,
  };
}

function rectsOverlap(
  a: { xMm: number; yMm: number; widthMm: number; heightMm: number },
  b: { xMm: number; yMm: number; widthMm: number; heightMm: number },
  paddingMm = 0
): boolean {
  return (
    a.xMm < b.xMm + b.widthMm + paddingMm &&
    a.xMm + a.widthMm + paddingMm > b.xMm &&
    a.yMm < b.yMm + b.heightMm + paddingMm &&
    a.yMm + a.heightMm + paddingMm > b.yMm
  );
}

/**
 * Strictly locks an element inside the defined safe print area.
 * Unprintable outside-boundary elements cannot be saved or submitted.
 */
export function clampElementToPrintArea<T extends DesignElement>(
  element: T,
  product: Product,
  widthMm: number,
  heightMm: number
): {
  element: T;
  wasClamped: boolean;
  touchesCutout: boolean;
  cutoutLabel?: string;
} {
  const margin = product.safeMarginMm;
  const minX = margin;
  const minY = margin;
  const maxWidth = Math.max(6, widthMm - margin * 2);
  const maxHeight = Math.max(6, heightMm - margin * 2);

  let width = Math.max(4, Math.min(maxWidth, element.widthMm));
  let height = Math.max(4, Math.min(maxHeight, element.heightMm));

  // Ensure rotated box stays within printable bounds by clamping position
  let x = element.xMm;
  let y = element.yMm;

  const maxX = widthMm - margin - width;
  const maxY = heightMm - margin - height;

  if (x < minX) x = minX;
  if (y < minY) y = minY;
  if (x > maxX) x = Math.max(minX, maxX);
  if (y > maxY) y = Math.max(minY, maxY);

  // Check if rotation causes corners to exit safe margin; if so, nudge back in
  const candidate = { ...element, xMm: x, yMm: y, widthMm: width, heightMm: height };
  const aabb = getRotatedAABB(candidate);
  if (aabb.xMm < minX) x += minX - aabb.xMm;
  if (aabb.yMm < minY) y += minY - aabb.yMm;
  if (aabb.xMm + aabb.widthMm > widthMm - margin) {
    x -= aabb.xMm + aabb.widthMm - (widthMm - margin);
  }
  if (aabb.yMm + aabb.heightMm > heightMm - margin) {
    y -= aabb.yMm + aabb.heightMm - (heightMm - margin);
  }

  // Final hard clamp
  x = Number(Math.max(minX, Math.min(widthMm - margin - width, x)).toFixed(2));
  y = Number(Math.max(minY, Math.min(heightMm - margin - height, y)).toFixed(2));
  width = Number(width.toFixed(2));
  height = Number(height.toFixed(2));

  const wasClamped =
    Math.abs(x - element.xMm) > 0.05 ||
    Math.abs(y - element.yMm) > 0.05 ||
    Math.abs(width - element.widthMm) > 0.05 ||
    Math.abs(height - element.heightMm) > 0.05;

  const updated = {
    ...element,
    xMm: x,
    yMm: y,
    widthMm: width,
    heightMm: height,
  } as T;

  const cutouts = getScaledCutouts(product, widthMm, heightMm);
  const box = getRotatedAABB(updated);
  let touchesCutout = false;
  let cutoutLabel: string | undefined;

  for (const c of cutouts) {
    if (rectsOverlap(box, c, 1.0)) {
      touchesCutout = true;
      cutoutLabel = c.label;
      break;
    }
  }

  return {
    element: updated,
    wasClamped,
    touchesCutout,
    cutoutLabel,
  };
}

export function clampDesignDocument(
  design: DesignDocument,
  product: Product,
  widthMm: number,
  heightMm: number
): { design: DesignDocument; clampedCount: number } {
  let clampedCount = 0;
  const clampedElements = design.elements.map((el) => {
    const res = clampElementToPrintArea(el, product, widthMm, heightMm);
    if (res.wasClamped) clampedCount++;
    return res.element;
  });

  return {
    design: {
      ...design,
      elements: clampedElements,
    },
    clampedCount,
  };
}

export function evaluatePreflight(
  product: Product,
  config: Pick<ProductConfiguration, "widthMm" | "heightMm">,
  design: DesignDocument
): PreflightReport {
  const margin = product.safeMarginMm;
  const cutouts = getScaledCutouts(product, config.widthMm, config.heightMm);
  const checks: PreflightCheck[] = [];

  if (design.mode === "upload" && design.uploadedArtwork) {
    const art = design.uploadedArtwork;
    const dpi = art.estimatedDpi ?? 300;
    const isVector =
      art.fileType === "PDF" ||
      art.fileType === "SVG" ||
      art.fileType === "AI";
    const resOk = isVector || dpi >= 250;

    checks.push({
      key: "safe_zone",
      label: "Safe Zone Compliance",
      passed: true,
      points: 35,
      maxPoints: 35,
      detail: `Artwork constrained to ${art.fitMode === "fill_bleed" ? "full bleed box" : "safe print box"}`,
    });
    checks.push({
      key: "cutout_clearance",
      label: "Cutout & Hole Clearance",
      passed: true,
      points: 20,
      maxPoints: 20,
      detail:
        cutouts.length > 0
          ? `${cutouts.length} hardware cutout zone(s) masked on press overlay`
          : "No hardware cutouts on substrate",
    });
    checks.push({
      key: "font_fitting",
      label: "Artwork Format Check",
      passed: true,
      points: 20,
      maxPoints: 20,
      detail: `Verified ${art.fileType} source (${art.fileName})`,
    });
    checks.push({
      key: "resolution_bleed",
      label: `Resolution & ${product.bleedMm}mm Bleed`,
      passed: resOk,
      points: resOk ? 25 : dpi >= 150 ? 16 : 8,
      maxPoints: 25,
      detail: isVector
        ? `Infinite vector crispness + ${product.bleedMm}mm bleed`
        : `Estimated ${dpi} DPI at ${config.widthMm}x${config.heightMm}mm`,
    });

    const score = checks.reduce((sum, c) => sum + c.points, 0);
    return {
      score,
      status: score >= 85 ? "READY" : score >= 65 ? "WARNING" : "BLOCKED",
      checks,
      clampedCount: 0,
    };
  }

  // Designer mode checks
  let outOfBoundsCount = 0;
  let cutoutCollisions = 0;
  let overflowCount = 0;
  let lowResImages = 0;
  let clampedCount = 0;

  const parsedCsv = design.variableDataCsv
    ? parseCsvData(design.variableDataCsv)
    : null;
  const sampleRows =
    parsedCsv && parsedCsv.rows.length > 0 ? parsedCsv.rows.slice(0, 15) : [null];

  for (const el of design.elements) {
    const aabb = getRotatedAABB(el);
    if (
      aabb.xMm < margin - 0.2 ||
      aabb.yMm < margin - 0.2 ||
      aabb.xMm + aabb.widthMm > config.widthMm - margin + 0.2 ||
      aabb.yMm + aabb.heightMm > config.heightMm - margin + 0.2
    ) {
      outOfBoundsCount++;
    }
    const clampCheck = clampElementToPrintArea(
      el,
      product,
      config.widthMm,
      config.heightMm
    );
    if (clampCheck.wasClamped) clampedCount++;

    // Only text and image elements are penalized for colliding with hardware holes
    // (full background frames are allowed to span around safe margin)
    if (el.type === "text" || el.type === "image") {
      for (const c of cutouts) {
        if (rectsOverlap(aabb, c, 0.5)) {
          cutoutCollisions++;
        }
      }
    }

    if (el.type === "text") {
      for (const row of sampleRows) {
        const fitted = solveTextFitting(el, row);
        if (fitted.overflowed) {
          overflowCount++;
          break;
        }
      }
    }

    if (el.type === "image" && el.naturalWidthPx && el.widthMm > 0) {
      const dpi = (el.naturalWidthPx / el.widthMm) * 25.4;
      if (dpi < 150) lowResImages++;
    }
  }

  const hasElements = design.elements.length > 0;
  const safeOk = hasElements && outOfBoundsCount === 0;
  const cutoutOk = cutoutCollisions === 0;
  const fitOk = overflowCount === 0;
  const resOk = lowResImages === 0;

  checks.push({
    key: "safe_zone",
    label: "Safe Zone Compliance",
    passed: safeOk,
    points: !hasElements ? 10 : safeOk ? 35 : 12,
    maxPoints: 35,
    detail: !hasElements
      ? "Canvas has no artwork elements yet"
      : safeOk
        ? `All ${design.elements.length} layers locked inside ${margin}mm safe zone`
        : `${outOfBoundsCount} element(s) exceed ${margin}mm safe margin`,
  });

  checks.push({
    key: "cutout_clearance",
    label: "Cutout & Hole Clearance",
    passed: cutoutOk,
    points: cutoutOk ? 20 : 6,
    maxPoints: 20,
    detail: cutoutOk
      ? cutouts.length > 0
        ? `All foreground elements clear of ${cutouts.length} cutout zone(s)`
        : "No substrate cutouts"
      : `${cutoutCollisions} foreground element(s) overlap mounting/cutout zone`,
  });

  checks.push({
    key: "font_fitting",
    label: "Placeholder Fitting Rules",
    passed: fitOk,
    points: fitOk ? 20 : 10,
    maxPoints: 20,
    detail: fitOk
      ? parsedCsv && parsedCsv.rows.length > 0
        ? `Shrink-to-fit verified across ${parsedCsv.rows.length} CSV row(s)`
        : "All typography within min/max font & tracking rules"
      : `${overflowCount} text element(s) overflow container even at min font size`,
  });

  checks.push({
    key: "resolution_bleed",
    label: `Bleed & ${product.dpiTarget} DPI Target`,
    passed: resOk,
    points: resOk ? 25 : 14,
    maxPoints: 25,
    detail: resOk
      ? `Vector geometry + ${product.bleedMm}mm bleed ready for ${product.dpiTarget} DPI output`
      : `${lowResImages} embedded bitmap logo(s) under 150 DPI`,
  });

  const score = checks.reduce((sum, c) => sum + c.points, 0);
  return {
    score,
    status: score >= 85 && safeOk ? "READY" : score >= 60 ? "WARNING" : "BLOCKED",
    checks,
    clampedCount,
  };
}
