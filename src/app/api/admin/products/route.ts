import { NextResponse } from "next/server";
import { z } from "zod";
import {
  adminUpsertDivision,
  adminUpsertProduct,
  getCurrentUser,
  listDivisions,
  listProducts,
  listTemplates,
} from "@/lib/data/repository";

const DivisionSchema = z.object({
  kind: z.literal("division"),
  data: z.object({
    id: z.string().min(2),
    slug: z.string().min(2),
    name: z.string().min(2),
    code: z.string().min(2),
    tagline: z.string().min(2),
    description: z.string().min(2),
    leadTimeDays: z.string().min(2),
    accentHex: z.string().min(4),
    sortOrder: z.number().int(),
    isActive: z.boolean(),
  }),
});

const ProductPatchSchema = z.object({
  kind: z.literal("product"),
  data: z.any(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const [divisions, products, templates] = await Promise.all([
    listDivisions(true),
    listProducts(true),
    listTemplates(),
  ]);
  return NextResponse.json({ divisions, products, templates });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const body = await request.json();
    if (body?.kind === "division") {
      const parsed = DivisionSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid division payload" }, { status: 400 });
      }
      const div = await adminUpsertDivision(parsed.data.data);
      return NextResponse.json({ division: div });
    }
    const parsedProd = ProductPatchSchema.safeParse(body);
    if (!parsedProd.success) {
      return NextResponse.json({ error: "Invalid product payload" }, { status: 400 });
    }
    const product = await adminUpsertProduct(parsedProd.data.data);
    return NextResponse.json({ product });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Catalog update failed" },
      { status: 400 }
    );
  }
}
