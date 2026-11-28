import { describe, expect, it } from "vitest";
import { SEED_ORDERS, SEED_PRODUCTS, SEED_TEMPLATES } from "@/lib/data/seed";
import { buildXeroInvoicePayload, exportOrdersToXeroCsv } from "@/lib/integrations/xero";
import { calculatePrice } from "@/lib/pricing/engine";
import { buildProductionBundle } from "@/lib/print/bundle.server";
import {
  clampElementToPrintArea,
  evaluatePreflight,
} from "@/lib/print/constraints";
import { parseCsvData } from "@/lib/print/csv";
import { solveTextFitting } from "@/lib/print/fitting";
import { generateInvoicePdfBuffer } from "@/lib/print/invoice-pdf.server";
import { generatePrintPdfBuffer } from "@/lib/print/pdf-generator.server";
import { generatePrintPngBuffer } from "@/lib/print/png-generator.server";
import type { TextDesignElement } from "@/lib/types/domain";

describe("Pricing & Volume Discount Engine", () => {
  const labels = SEED_PRODUCTS.find((p) => p.slug === "die-cut-vinyl-labels")!;

  it("computes dynamic mm area pricing and automatic volume discounts", () => {
    const p10 = calculatePrice(labels, {
      widthMm: 90,
      heightMm: 55,
      materialId: "mat-poly-white",
      finishId: "fin-matte-uv",
      quantity: 10,
    });
    const p100 = calculatePrice(labels, {
      widthMm: 90,
      heightMm: 55,
      materialId: "mat-poly-white",
      finishId: "fin-matte-uv",
      quantity: 100,
    });
    const p500 = calculatePrice(labels, {
      widthMm: 90,
      heightMm: 55,
      materialId: "mat-poly-white",
      finishId: "fin-matte-uv",
      quantity: 500,
    });

    expect(p10.discountPercent).toBe(0);
    expect(p100.discountPercent).toBe(25);
    expect(p500.discountPercent).toBe(45);
    expect(p100.discountedUnitPrice).toBeLessThan(p10.discountedUnitPrice);
    expect(p500.discountedUnitPrice).toBeLessThan(p100.discountedUnitPrice);
    expect(p100.totalGross).toBeCloseTo(p100.netSubtotal + p100.vatAmount, 2);
  });

  it("clamps oversized dimensions to product bounds", () => {
    const res = calculatePrice(labels, {
      widthMm: 9999,
      heightMm: 5,
      materialId: "mat-brushed-alu",
      finishId: "fin-gloss-lam",
      quantity: 25,
    });
    // maxWidthMm=300, minHeightMm=20 => 60 cm2
    expect(res.areaSqCm).toBe(60);
    expect(res.discountPercent).toBe(12);
  });
});

describe("Designer Safe-Zone Constraints & Placeholder Fitting", () => {
  const raceBib = SEED_PRODUCTS.find((p) => p.slug === "tyvek-race-bibs")!;

  it("clamps elements strictly inside safe margin and detects cutout overlaps", () => {
    const rawEl: TextDesignElement = {
      id: "t1",
      type: "text",
      name: "Test",
      xMm: -15,
      yMm: 2,
      widthMm: 100,
      heightMm: 16,
      rotationDeg: 0,
      opacity: 1,
      text: "EDGE TEST",
      fontFamily: "Space Grotesk",
      fontWeight: 700,
      fontStyle: "normal",
      fontSizePt: 16,
      letterSpacingEm: 0,
      color: "#11141B",
      textAlign: "left",
      fitting: {
        shrinkToFit: true,
        minFontSizePt: 8,
        maxFontSizePt: 20,
        minTrackingEm: -0.04,
        maxTrackingEm: 0.1,
      },
    };

    const clamped = clampElementToPrintArea(rawEl, raceBib, 210, 150);
    expect(clamped.wasClamped).toBe(true);
    expect(clamped.element.xMm).toBeGreaterThanOrEqual(raceBib.safeMarginMm);
    expect(clamped.element.yMm).toBeGreaterThanOrEqual(raceBib.safeMarginMm);
    // Clamped to top-left corner at (9,9) overlaps pin-tl eyelet at (7,7)
    expect(clamped.touchesCutout).toBe(true);
  });

  it("tightens tracking and shrinks long names via per-placeholder fitting rules", () => {
    const bibTemplate = SEED_TEMPLATES.find((t) => t.id === "tpl-race-marathon")!;
    const nameEl = bibTemplate.elements.find(
      (e) => e.id === "el-bib-name"
    ) as TextDesignElement;

    const shortFit = solveTextFitting(nameEl, { name: "JANE DOE" });
    const longFit = solveTextFitting(nameEl, {
      name: "BARTHOLOMEW MAXIMILIAN VON DER SCHWARZENBERG-ALDER",
    });

    expect(shortFit.resolvedText).toBe("JANE DOE");
    expect(longFit.computedFontSizePt).toBeLessThan(shortFit.computedFontSizePt);
    expect(longFit.computedFontSizePt).toBeGreaterThanOrEqual(
      nameEl.fitting.minFontSizePt
    );
    expect(longFit.wasFitted).toBe(true);
  });

  it("computes high preflight score for compliant designs", () => {
    const order = SEED_ORDERS[0];
    const report = evaluatePreflight(raceBib, order.config, order.design);
    expect(report.score).toBeGreaterThanOrEqual(90);
    expect(report.status).toBe("READY");
  });
});

describe("Server Print-File & CSV Variable-Data Merge Engine", () => {
  it("parses CSV variable data and builds high-res PDF, 300 DPI PNG, and ZIP bundle", async () => {
    const order = SEED_ORDERS[0]; // Race bibs with 4 CSV rows
    const raceBib = SEED_PRODUCTS.find((p) => p.id === order.productId)!;

    const csv = parseCsvData(order.design.variableDataCsv || "");
    expect(csv.rows.length).toBe(4);

    const pdfBuf = await generatePrintPdfBuffer({
      order,
      product: raceBib,
      rows: csv.rows,
    });
    expect(pdfBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdfBuf.length).toBeGreaterThan(5000);

    const pngOut = generatePrintPngBuffer({
      product: raceBib,
      config: order.config,
      design: order.design,
      rowData: csv.rows[0],
    });
    // PNG magic header: 89 50 4E 47
    expect(pngOut.buffer[0]).toBe(0x89);
    expect(pngOut.buffer[1]).toBe(0x50);
    expect(pngOut.effectiveDpi).toBe(300);

    const bundle = await buildProductionBundle({ order, product: raceBib });
    expect(bundle.folderName).toBe(order.outputFolderName);
    // 1 master pdf + 1 master png + 4 row pdfs + 4 row pngs = 10 files
    expect(bundle.filesManifest.length).toBe(10);
    expect(bundle.zipBuffer.length).toBeGreaterThan(20000);

    const invoicePdf = await generateInvoicePdfBuffer(order);
    expect(invoicePdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  }, 15000);
});

describe("Xero Accounting Integration", () => {
  it("builds valid Xero ACCREC payload and CSV export", () => {
    const order = SEED_ORDERS[1];
    const payload = buildXeroInvoicePayload({
      orderNumber: order.orderNumber,
      user: {
        fullName: order.customerName,
        email: order.customerEmail,
        companyName: "Trailworks Events Ltd",
        vatNumber: "GB884120319",
      },
      productName: order.productName,
      config: order.config,
      pricing: order.pricing,
    });
    expect(payload.Type).toBe("ACCREC");
    expect(payload.Total).toBe(order.pricing.totalGross);

    const csv = exportOrdersToXeroCsv([order]);
    expect(csv).toContain("ContactName,EmailAddress,InvoiceNumber");
    expect(csv).toContain(order.orderNumber);
  });
});
