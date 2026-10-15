import { createClient } from "@supabase/supabase-js";
import { supabaseServerKey, supabaseUrl } from "@/lib/supabase/keys";

export function createAdminClient() {
  return createClient(supabaseUrl(), supabaseServerKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
