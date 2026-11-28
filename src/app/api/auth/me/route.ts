import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, updateUserProfile } from "@/lib/data/repository";

const ProfilePatchSchema = z.object({
  fullName: z.string().min(2).max(120),
  companyName: z.string().max(120).optional(),
  vatNumber: z.string().max(40).optional(),
  phone: z.string().max(40).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = ProfilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile update" },
      { status: 400 }
    );
  }

  const updated = await updateUserProfile(user.id, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }
  return NextResponse.json({ user: updated });
}
