import { NextResponse } from "next/server";
import { z } from "zod";
import { actOnOrderProof, getCurrentUser } from "@/lib/data/repository";

const ProofActionSchema = z.object({
  action: z.enum(["approve", "request_changes", "submit_revision"]),
  comment: z.string().max(1000).optional(),
  updatedDesign: z.any().optional(),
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
    const { id: orderId } = await context.params;
    const body = await request.json();
    const parsed = ProofActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid proof action" },
        { status: 400 }
      );
    }

    const result = await actOnOrderProof({
      orderId,
      actor: user,
      action: parsed.data.action,
      comment: parsed.data.comment,
      updatedDesign: parsed.data.updatedDesign,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Proof update failed" },
      { status: 400 }
    );
  }
}
