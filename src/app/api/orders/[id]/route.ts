import { NextResponse } from "next/server";
import { getCurrentUser, getOrderDetailForActor } from "@/lib/data/repository";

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

  // Note: repository already sets productionFiles = [] for customers.
  return NextResponse.json(detail);
}
