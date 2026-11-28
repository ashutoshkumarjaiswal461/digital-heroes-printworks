import { NextResponse } from "next/server";
import { z } from "zod";
import {
  adminUpdateUser,
  getCurrentUser,
  listAllUsersForAdmin,
} from "@/lib/data/repository";

const UpdateUserSchema = z.object({
  targetUserId: z.string().min(1),
  role: z.enum(["customer", "admin"]).optional(),
  status: z.enum(["active", "suspended"]).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const users = await listAllUsersForAdmin();
  return NextResponse.json({ users });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = UpdateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid user update" }, { status: 400 });
  }

  const updated = await adminUpdateUser(parsed.data);
  if (!updated) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  return NextResponse.json({ user: updated });
}
