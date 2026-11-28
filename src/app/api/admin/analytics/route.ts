import { NextResponse } from "next/server";
import {
  getAdminAnalytics,
  getCurrentUser,
  listEmailLogsForActor,
} from "@/lib/data/repository";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [analytics, emailLogs] = await Promise.all([
    getAdminAnalytics(),
    listEmailLogsForActor(user),
  ]);

  return NextResponse.json({ analytics, emailLogs });
}
