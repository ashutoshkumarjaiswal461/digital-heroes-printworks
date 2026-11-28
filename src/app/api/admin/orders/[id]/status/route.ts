import { NextResponse } from "next/server";
import { z } from "zod";
import { advanceOrderStatus, getCurrentUser } from "@/lib/data/repository";

const StatusSchema = z.object({
  toStatus: z.enum([
    "QUOTE",
    "ORDER",
    "ARTWORK",
    "PROOF",
    "PRODUCTION",
    "COMPLETED",
  ]),
  note: z.string().max(400).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = StatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status update" },
        { status: 400 }
      );
    }

    const order = await advanceOrderStatus({
      orderId: id,
      toStatus: parsed.data.toStatus,
      actor: user,
      note: parsed.data.note,
    });
    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Pipeline update failed" },
      { status: 400 }
    );
  }
}
