import { NextResponse } from "next/server";
import { getCurrentUser, getOrderDetailForActor } from "@/lib/data/repository";
import { generateInvoicePdfBuffer } from "@/lib/print/invoice-pdf.server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const detail = await getOrderDetailForActor(id, user);
  if (!detail) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const pdfBuffer = await generateInvoicePdfBuffer(detail.order);
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${detail.order.xeroPayload.InvoiceNumber}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
