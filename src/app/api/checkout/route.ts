import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createOrderFromCheckout,
  getCurrentUser,
  getProductBySlugOrId,
} from "@/lib/data/repository";
import { getStripeClient } from "@/lib/integrations/stripe";
import { calculatePrice } from "@/lib/pricing/engine";

const CheckoutSchema = z.object({
  productId: z.string().min(1),
  jobTitle: z.string().min(1).max(160),
  config: z.object({
    productId: z.string(),
    productSlug: z.string(),
    divisionSlug: z.string(),
    widthMm: z.number().positive(),
    heightMm: z.number().positive(),
    orientation: z.enum(["landscape", "portrait", "square"]),
    materialId: z.string(),
    materialName: z.string(),
    finishId: z.string(),
    finishName: z.string(),
    quantity: z.number().int().min(1).max(50000),
  }),
  design: z.any(),
  shippingAddress: z.object({
    recipientName: z.string().min(2),
    companyName: z.string().optional(),
    line1: z.string().min(3),
    line2: z.string().optional(),
    city: z.string().min(2),
    postcode: z.string().min(2),
    country: z.string().min(2),
  }),
  paymentMethod: z.enum(["stripe", "sandbox_pci"]).default("sandbox_pci"),
  saveToLibrary: z.boolean().optional(),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in before placing an order." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = CheckoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid checkout payload" },
        { status: 400 }
      );
    }

    const product = await getProductBySlugOrId(parsed.data.productId);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const pricing = calculatePrice(product, parsed.data.config);
    const stripe = getStripeClient();

    let paymentProvider: "stripe" | "sandbox_pci" = "sandbox_pci";
    let paymentIntentId = `pi_pci_test_${crypto.randomBytes(6).toString("hex")}`;

    // If real Stripe keys are provided and user chose stripe, create a real PaymentIntent record
    if (parsed.data.paymentMethod === "stripe" && stripe) {
      const intent = await stripe.paymentIntents.create({
        amount: Math.round(pricing.totalGross * 100),
        currency: "gbp",
        automatic_payment_methods: { enabled: true },
        metadata: {
          userId: user.id,
          productId: product.id,
          jobTitle: parsed.data.jobTitle,
        },
      });
      paymentProvider = "stripe";
      paymentIntentId = intent.id;
    }

    const { order, proof } = await createOrderFromCheckout({
      user,
      productId: product.id,
      jobTitle: parsed.data.jobTitle,
      config: parsed.data.config,
      design: parsed.data.design,
      shippingAddress: parsed.data.shippingAddress,
      paymentProvider,
      paymentIntentId,
      saveToLibrary: parsed.data.saveToLibrary ?? true,
    });

    return NextResponse.json({ order, proof }, { status: 201 });
  } catch (err) {
    console.error("Checkout error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed" },
      { status: 400 }
    );
  }
}
