import { NextResponse } from "next/server";
import {
  getCurrentUser,
  listAllOrdersForAdmin,
} from "@/lib/data/repository";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const orders = await listAllOrdersForAdmin({
    status: searchParams.get("status") || undefined,
    division: searchParams.get("division") || undefined,
    search: searchParams.get("search") || undefined,
    dateFrom: searchParams.get("dateFrom") || undefined,
    dateTo: searchParams.get("dateTo") || undefined,
  });

  return NextResponse.json({ orders });
}
