import type { PrintFontFamily, TextDesignElement } from "@/lib/types/domain";

const PT_TO_MM = 0.352778;

const FONT_AVG_ADVANCE_RATIO: Record<PrintFontFamily, number> = {
  "Space Grotesk": 0.57,
  Inter: 0.54,
  "JetBrains Mono": 0.6,
  "Instrument Serif": 0.48,
};

export interface FittedTextResult {
  resolvedText: string;
  computedFontSizePt: number;
  computedLetterSpacingEm: number;
  lines: string[];
  lineHeightMm: number;
  overflowed: boolean;
  wasFitted: boolean;
}

export function resolveTextPlaceholders(
  rawText: string,
  rowData?: Record<string, string> | null
): string {
  if (!rawText) return "";
  return rawText.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, key: string) => {
    if (rowData && rowData[key] !== undefined && rowData[key] !== "") {
      return String(rowData[key]);
    }
    return key.toUpperCase();
  });
}

export function extractPlaceholderKeys(elements: Array<{ type: string; text?: string; placeholderKey?: string }>): string[] {
  const keys = new Set<string>();
  for (const el of elements) {
    if (el.type !== "text") continue;
    if (el.placeholderKey) keys.add(el.placeholderKey);
    const matches = (el.text || "").matchAll(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g);
    for (const m of matches) {
      keys.add(m[1]);
    }
  }
  return Array.from(keys);
}

function charAdvanceFactor(ch: string): number {
  if (ch === " ") return 0.32;
  if ("ilI1.,:;|!'`".includes(ch)) return 0.35;
  if ("mwMW@#%&".includes(ch)) return 0.85;
  if (ch >= "A" && ch <= "Z") return 0.68;
  if (ch >= "0" && ch <= "9") return 0.62;
  return 0.55;
}

export function estimateLineWidthMm(
  line: string,
  fontSizePt: number,
  letterSpacingEm: number,
  fontFamily: PrintFontFamily,
  fontWeight: 400 | 700
): number {
  if (!line.length) return 0;
  const fontScale = FONT_AVG_ADVANCE_RATIO[fontFamily] / 0.55;
  const weightScale = fontWeight === 700 ? 1.05 : 1.0;
  const fontSizeMm = fontSizePt * PT_TO_MM;

  let units = 0;
  for (let i = 0; i < line.length; i++) {
    units += charAdvanceFactor(line[i]) * fontScale * weightScale;
  }
  const trackingMm = Math.max(0, line.length - 1) * letterSpacingEm * fontSizeMm;
  return units * fontSizeMm + trackingMm;
}

function wrapWordsToWidth(
  text: string,
  maxWidthMm: number,
  fontSizePt: number,
  letterSpacingEm: number,
  fontFamily: PrintFontFamily,
  fontWeight: 400 | 700
): string[] {
  const explicitLines = text.split(/\r?\n/);
  const result: string[] = [];

  for (const rawLine of explicitLines) {
    const words = rawLine.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      result.push("");
      continue;
    }

    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      const w = estimateLineWidthMm(
        candidate,
        fontSizePt,
        letterSpacingEm,
        fontFamily,
        fontWeight
      );
      if (w <= maxWidthMm) {
        current = candidate;
      } else {
        result.push(current);
        current = words[i];
      }
    }
    result.push(current);
  }

  return result;
}

/**
 * Deterministic isomorphic fitting solver shared between browser Designer
 * and server-side PDF/PNG print engine.
 * Applies:
 * 1) Horizontal tracking compression down to minTrackingEm
 * 2) Shrink-to-fit font reduction down to minFontSizePt
 * 3) Word wrapping check against box height
 */
export function solveTextFitting(
  element: TextDesignElement,
  rowData?: Record<string, string> | null
): FittedTextResult {
  const resolvedText = resolveTextPlaceholders(element.text, rowData);
  const minFont = Math.max(4, element.fitting?.minFontSizePt ?? 6);
  const maxFont = Math.max(minFont, element.fitting?.maxFontSizePt ?? 120);
  const minTrack = element.fitting?.minTrackingEm ?? -0.05;
  const maxTrack = element.fitting?.maxTrackingEm ?? 0.25;
  const shrinkToFit = element.fitting?.shrinkToFit ?? true;

  let fontSize = Math.min(maxFont, Math.max(minFont, element.fontSizePt));
  let tracking = Math.min(maxTrack, Math.max(minTrack, element.letterSpacingEm));

  const targetW = Math.max(4, element.widthMm - 1.5);
  const targetH = Math.max(3, element.heightMm);

  const singleLineFits = (fs: number, tr: number) =>
    !resolvedText.includes("\n") &&
    estimateLineWidthMm(
      resolvedText,
      fs,
      tr,
      element.fontFamily,
      element.fontWeight
    ) <= targetW &&
    fs * PT_TO_MM * 1.15 <= targetH;

  const multiLineFits = (fs: number, tr: number) => {
    const lines = wrapWordsToWidth(
      resolvedText,
      targetW,
      fs,
      tr,
      element.fontFamily,
      element.fontWeight
    );
    const maxLineW = Math.max(
      0,
      ...lines.map((l) =>
        estimateLineWidthMm(l, fs, tr, element.fontFamily, element.fontWeight)
      )
    );
    const totalH = lines.length * fs * PT_TO_MM * 1.18;
    return {
      fits: maxLineW <= targetW + 0.5 && totalH <= targetH + 0.5,
      lines,
    };
  };

  if (shrinkToFit) {
    // Phase 1: Tighten tracking first (up to 4% compression per PRD §04/§07)
    if (!singleLineFits(fontSize, tracking) && tracking > minTrack) {
      const steps = 6;
      const stepVal = (tracking - minTrack) / steps;
      for (let s = 1; s <= steps; s++) {
        const candidateTrack = Number((tracking - stepVal * s).toFixed(4));
        if (singleLineFits(fontSize, candidateTrack)) {
          tracking = candidateTrack;
          break;
        }
        if (s === steps) {
          tracking = minTrack;
        }
      }
    }

    // Phase 2: Shrink font size if single line or wrapped box still overflows
    if (!singleLineFits(fontSize, tracking)) {
      let check = multiLineFits(fontSize, tracking);
      while (!check.fits && fontSize > minFont) {
        fontSize = Math.max(minFont, Number((fontSize - 0.5).toFixed(1)));
        check = multiLineFits(fontSize, tracking);
        if (singleLineFits(fontSize, tracking)) {
          break;
        }
      }
    }
  }

  const finalSingleFits =
    !resolvedText.includes("\n") &&
    estimateLineWidthMm(
      resolvedText,
      fontSize,
      tracking,
      element.fontFamily,
      element.fontWeight
    ) <= targetW;

  const finalLines = finalSingleFits
    ? [resolvedText]
    : wrapWordsToWidth(
        resolvedText,
        targetW,
        fontSize,
        tracking,
        element.fontFamily,
        element.fontWeight
      );

  const lineHeightMm = fontSize * PT_TO_MM * 1.18;
  const maxLineWidth = Math.max(
    0,
    ...finalLines.map((l) =>
      estimateLineWidthMm(
        l,
        fontSize,
        tracking,
        element.fontFamily,
        element.fontWeight
      )
    )
  );
  const totalHeight = finalLines.length * lineHeightMm;
  const overflowed =
    maxLineWidth > targetW + 1.0 || totalHeight > targetH + 1.0;

  return {
    resolvedText,
    computedFontSizePt: fontSize,
    computedLetterSpacingEm: tracking,
    lines: finalLines,
    lineHeightMm,
    overflowed,
    wasFitted:
      Math.abs(fontSize - element.fontSizePt) > 0.1 ||
      Math.abs(tracking - element.letterSpacingEm) > 0.005,
  };
}
