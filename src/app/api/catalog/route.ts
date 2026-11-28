import { NextResponse } from "next/server";
import {
  listDivisions,
  listGalleryItems,
  listProducts,
  listTemplates,
} from "@/lib/data/repository";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const division = searchParams.get("division") || undefined;

  const [divisions, products, templates, gallery] = await Promise.all([
    listDivisions(false),
    listProducts(false),
    listTemplates(),
    listGalleryItems(division),
  ]);

  return NextResponse.json({ divisions, products, templates, gallery });
}
