import { NextResponse } from "next/server";
import { z } from "zod";
import { loginWithPassword } from "@/lib/data/repository";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide a valid email and password." },
        { status: 400 }
      );
    }

    const result = await loginWithPassword(
      parsed.data.email,
      parsed.data.password
    );
    if (result.error || !result.user) {
      return NextResponse.json(
        { error: result.error || "Authentication failed" },
        { status: 401 }
      );
    }

    return NextResponse.json({ user: result.user });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unexpected authentication error" },
      { status: 500 }
    );
  }
}
