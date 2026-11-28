import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { formatGBP } from "@/lib/pricing/engine";
import type { OrderRecord } from "@/lib/types/domain";

export async function generateInvoicePdfBuffer(order: OrderRecord): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Receipt ${order.xeroPayload.InvoiceNumber}`);
  const page = pdfDoc.addPage([595.28, 841.89]); // A4

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const ink = rgb(0.07, 0.08, 0.11);
  const slate = rgb(0.3, 0.34, 0.39);
  const accent = rgb(0.14, 0.33, 0.28);
  const border = rgb(0.85, 0.82, 0.77);

  // Header band
  page.drawRectangle({
    x: 42,
    y: 750,
    width: 511,
    height: 56,
    color: ink,
  });
  page.drawText("DIGITAL HEROES PRINTWORKS", {
    x: 58,
    y: 780,
    size: 15,
    font: fontBold,
    color: rgb(0.96, 0.95, 0.92),
  });
  page.drawText("VAT TAX RECEIPT & ORDER CONFIRMATION", {
    x: 58,
    y: 763,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.72, 0.45, 0.2),
  });
  page.drawText(order.xeroPayload.InvoiceNumber, {
    x: 410,
    y: 774,
    size: 12,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  // Bill To & Order Info
  page.drawText("BILLED TO", { x: 42, y: 716, size: 8, font: fontBold, color: accent });
  page.drawText(order.customerName, { x: 42, y: 700, size: 11, font: fontBold, color: ink });
  page.drawText(order.customerEmail, { x: 42, y: 685, size: 9.5, font: fontRegular, color: slate });
  page.drawText(
    `${order.shippingAddress.line1}, ${order.shippingAddress.city} ${order.shippingAddress.postcode}`,
    { x: 42, y: 670, size: 9, font: fontRegular, color: slate }
  );

  page.drawText("ORDER DETAILS", { x: 340, y: 716, size: 8, font: fontBold, color: accent });
  page.drawText(`Order Ref: ${order.orderNumber}`, { x: 340, y: 700, size: 9.5, font: fontBold, color: ink });
  page.drawText(`Date: ${order.createdAt.slice(0, 10)}`, { x: 340, y: 685, size: 9.5, font: fontRegular, color: slate });
  page.drawText(`Payment: ${order.paymentStatus.toUpperCase()} (${order.paymentProvider})`, {
    x: 340,
    y: 670,
    size: 9.5,
    font: fontRegular,
    color: slate,
  });

  // Table header
  page.drawRectangle({ x: 42, y: 618, width: 511, height: 24, color: rgb(0.94, 0.92, 0.88) });
  page.drawText("DESCRIPTION", { x: 52, y: 626, size: 8.5, font: fontBold, color: ink });
  page.drawText("QTY", { x: 345, y: 626, size: 8.5, font: fontBold, color: ink });
  page.drawText("UNIT NET", { x: 405, y: 626, size: 8.5, font: fontBold, color: ink });
  page.drawText("LINE TOTAL", { x: 485, y: 626, size: 8.5, font: fontBold, color: ink });

  // Line item
  page.drawText(order.productName, { x: 52, y: 594, size: 10, font: fontBold, color: ink });
  page.drawText(
    `${order.config.widthMm}x${order.config.heightMm}mm · ${order.config.materialName} · ${order.config.finishName}`,
    { x: 52, y: 579, size: 8.5, font: fontRegular, color: slate }
  );
  if (order.variableRowCount > 0) {
    page.drawText(`Variable Data CSV Merge: ${order.variableRowCount} distinct rows`, {
      x: 52,
      y: 565,
      size: 8.5,
      font: fontRegular,
      color: accent,
    });
  }
  page.drawText(String(order.config.quantity), { x: 345, y: 594, size: 10, font: fontRegular, color: ink });
  page.drawText(formatGBP(order.pricing.discountedUnitPrice), {
    x: 405,
    y: 594,
    size: 10,
    font: fontRegular,
    color: ink,
  });
  page.drawText(formatGBP(order.pricing.netSubtotal), {
    x: 485,
    y: 594,
    size: 10,
    font: fontBold,
    color: ink,
  });

  page.drawLine({ start: { x: 42, y: 545 }, end: { x: 553, y: 545 }, thickness: 1, color: border });

  // Totals
  page.drawText(`Volume Discount Applied:`, { x: 345, y: 518, size: 9.5, font: fontRegular, color: slate });
  page.drawText(`-${order.pricing.discountPercent}%`, { x: 485, y: 518, size: 9.5, font: fontBold, color: accent });

  page.drawText(`Net Subtotal:`, { x: 345, y: 498, size: 9.5, font: fontRegular, color: slate });
  page.drawText(formatGBP(order.pricing.netSubtotal), { x: 485, y: 498, size: 9.5, font: fontRegular, color: ink });

  page.drawText(`VAT (${Math.round(order.pricing.vatRate * 100)}%):`, {
    x: 345,
    y: 478,
    size: 9.5,
    font: fontRegular,
    color: slate,
  });
  page.drawText(formatGBP(order.pricing.vatAmount), { x: 485, y: 478, size: 9.5, font: fontRegular, color: ink });

  page.drawLine({ start: { x: 345, y: 465 }, end: { x: 553, y: 465 }, thickness: 1, color: ink });
  page.drawText(`TOTAL (INCL. VAT):`, { x: 345, y: 446, size: 11, font: fontBold, color: ink });
  page.drawText(formatGBP(order.pricing.totalGross), { x: 485, y: 446, size: 11, font: fontBold, color: accent });

  page.drawText(
    "Digital Heroes Printworks · Xero-Reconciled Transactional Receipt · VAT Reg GB102938475",
    { x: 42, y: 56, size: 8, font: fontRegular, color: slate }
  );

  return Buffer.from(await pdfDoc.save());
}
