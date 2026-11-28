import { NextResponse } from "next/server";
import {
  getCurrentUser,
  getOrderDetailForActor,
  listAllOrdersForAdmin,
  markOrdersXeroExported,
} from "@/lib/data/repository";
import { exportOrdersToXeroCsv } from "@/lib/integrations/xero";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") || "json";

  if (id === "all") {
    const orders = await listAllOrdersForAdmin();
    await markOrdersXeroExported(orders.map((o) => o.id));
    if (format === "csv") {
      const csv = exportOrdersToXeroCsv(orders);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="xero-invoices-batch.csv"`,
        },
      });
    }
    return NextResponse.json({
      invoices: orders.map((o) => o.xeroPayload),
    });
  }

  const detail = await getOrderDetailForActor(id, user);
  if (!detail) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  await markOrdersXeroExported([detail.order.id]);

  if (format === "csv") {
    const csv = exportOrdersToXeroCsv([detail.order]);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${detail.order.xeroPayload.InvoiceNumber}-xero.csv"`,
      },
    });
  }

  return NextResponse.json({ xeroInvoice: detail.order.xeroPayload });
}
