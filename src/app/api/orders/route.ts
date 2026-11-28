import { NextResponse } from "next/server";
import { getCurrentUser, listOrdersForCustomer } from "@/lib/data/repository";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const orders = await listOrdersForCustomer(user.id);
  return NextResponse.json({ orders });
}
