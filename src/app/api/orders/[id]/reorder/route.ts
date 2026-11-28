import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createOrderFromCheckout,
  getCurrentUser,
  getOrderDetailForActor,
} from "@/lib/data/repository";

const ReorderSchema = z.object({
  quantity: z.number().int().min(1).max(50000).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const detail = await getOrderDetailForActor(id, user);
    if (!detail) {
      return NextResponse.json({ error: "Source order not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = ReorderSchema.safeParse(body);
    const quantity = parsed.success && parsed.data.quantity
      ? parsed.data.quantity
      : detail.order.config.quantity;

    const { order, proof } = await createOrderFromCheckout({
      user,
      productId: detail.order.productId,
      jobTitle: `${detail.order.jobTitle} (Reorder)`,
      config: {
        ...detail.order.config,
        quantity,
      },
      design: detail.order.design,
      shippingAddress: detail.order.shippingAddress,
      paymentProvider: "sandbox_pci",
      paymentIntentId: `pi_reorder_${crypto.randomBytes(5).toString("hex")}`,
      saveToLibrary: false,
      sourceOrderId: detail.order.id,
    });

    return NextResponse.json({ order, proof }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reorder failed" },
      { status: 400 }
    );
  }
}
