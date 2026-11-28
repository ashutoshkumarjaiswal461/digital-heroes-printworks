import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getCurrentUser,
  listSavedDesignsForUser,
  saveCustomerDesign,
} from "@/lib/data/repository";

const SaveDesignSchema = z.object({
  title: z.string().min(1).max(120),
  productId: z.string().min(1),
  templateId: z.string().nullable().optional(),
  config: z.any(),
  design: z.any(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const designs = await listSavedDesignsForUser(user.id);
  return NextResponse.json({ designs });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to save designs to your account." },
      { status: 401 }
    );
  }
  try {
    const body = await request.json();
    const parsed = SaveDesignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid design payload" },
        { status: 400 }
      );
    }

    const saved = await saveCustomerDesign({
      user,
      title: parsed.data.title,
      productId: parsed.data.productId,
      templateId: parsed.data.templateId,
      config: parsed.data.config,
      design: parsed.data.design,
    });
    return NextResponse.json({ design: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Save failed" },
      { status: 400 }
    );
  }
}
