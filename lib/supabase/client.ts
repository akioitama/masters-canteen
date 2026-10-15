import { createBrowserClient } from "@supabase/ssr";
import { supabaseBrowserKey, supabaseUrl } from "@/lib/supabase/keys";

export function createClient() {
  return createBrowserClient(supabaseUrl(), supabaseBrowserKey());
}
