import { NextResponse } from "next/server";
import { z } from "zod";
import { getProductBySlugOrId } from "@/lib/data/repository";
import { calculatePrice } from "@/lib/pricing/engine";

const PriceQuerySchema = z.object({
  productId: z.string().min(1),
  widthMm: z.number().positive(),
  heightMm: z.number().positive(),
  materialId: z.string().min(1),
  finishId: z.string().min(1),
  quantity: z.number().int().min(1).max(50000),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = PriceQuerySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid parameters" },
        { status: 400 }
      );
    }

    const product = await getProductBySlugOrId(parsed.data.productId);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const pricing = calculatePrice(product, parsed.data);
    return NextResponse.json({ pricing });
  } catch {
    return NextResponse.json({ error: "Pricing calculation failed" }, { status: 400 });
  }
}
