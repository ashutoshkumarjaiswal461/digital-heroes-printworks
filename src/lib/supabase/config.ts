export function getSupabaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  if (!raw) return "";
  try {
    return new URL(raw).origin;
  } catch {
    return raw.replace(/\/+$/, "");
  }
}

export function isSupabaseConfigured(): boolean {
  const url = getSupabaseUrl();
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      anon &&
      !url.includes("your-new-project-ref") &&
      !anon.includes("your-new-supabase-anon-key") &&
      url.startsWith("https://")
  );
}

export function isSupabaseAdminConfigured(): boolean {
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(
    isSupabaseConfigured() &&
      service &&
      !service.includes("your-new-supabase-service-role-key")
  );
}
