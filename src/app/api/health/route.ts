import { NextResponse } from "next/server";
import { isStripeConfigured } from "@/lib/integrations/stripe";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "digital-heroes-printworks",
    mode: isSupabaseConfigured() ? "supabase" : "local-sandbox",
    integrations: {
      supabase: isSupabaseConfigured(),
      stripe: isStripeConfigured(),
      smtp: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
      xeroReady: true,
    },
    timestamp: new Date().toISOString(),
  });
}
