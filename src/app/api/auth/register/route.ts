import { NextResponse } from "next/server";
import { z } from "zod";
import { registerCustomer } from "@/lib/data/repository";

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  fullName: z.string().min(2, "Full name is required"),
  companyName: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration fields" },
        { status: 400 }
      );
    }

    const result = await registerCustomer(parsed.data);
    if (result.error || !result.user) {
      return NextResponse.json(
        { error: result.error || "Registration failed" },
        { status: 400 }
      );
    }

    return NextResponse.json({ user: result.user }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Unexpected registration error" },
      { status: 500 }
    );
  }
}
