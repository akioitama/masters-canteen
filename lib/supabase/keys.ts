export function supabaseUrl() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL in .env.local.");
  }
  return url;
}

export function supabaseBrowserKey() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!key) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.");
  }
  return key;
}

/** Server-only. Prefer the secret key; the publishable key is for the browser. */
export function supabaseServerKey() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!key) {
    throw new Error("Set SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }
  return key;
}
