import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { mockSupabase, initMockBackend, mockDocumentsApi } from "./mockSupabase";
import { cloudflareClient, CLOUDFLARE_FUNCTIONS_URL, documentsApi as cloudflareDocumentsApi } from "./cloudflareClient";

export const SUPABASE_URL = "https://pvawptdrpapdhhwdoyxz.supabase.co";
export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB2YXdwdGRycGFwZGhod2RveXh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4MzY5ODQsImV4cCI6MjA5MTQxMjk4NH0.SjmTu5897j3GSLQmagSghGOc47NhKfB5YoIdWVWrq3k";

// "mock" (in-browser, no backend), "cloudflare" (D1 + Worker, see
// cloudflare-migration/), or unset for the real (currently unreachable)
// Supabase project. Sets both VITE_USE_MOCK (legacy flag, still read
// elsewhere) and VITE_BACKEND to pick.
const BACKEND = import.meta.env.VITE_BACKEND ?? (import.meta.env.VITE_USE_MOCK === "true" ? "mock" : "supabase");

const realClient = () =>
  createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storage: localStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "implicit",
    },
  });

if (BACKEND === "mock") initMockBackend();

export const supabase: ReturnType<typeof realClient> = (
  BACKEND === "mock" ? mockSupabase : BACKEND === "cloudflare" ? cloudflareClient : realClient()
) as unknown as ReturnType<typeof realClient>;

// The base URL authFlow.ts's raw fetch() calls hit for the two-step login.
// Real Supabase: its own functions URL. Cloudflare: the deployed Worker.
// Mock: irrelevant — mockSupabase patches window.fetch globally instead.
export const FUNCTIONS_BASE_URL =
  BACKEND === "cloudflare" ? `${CLOUDFLARE_FUNCTIONS_URL()}/auth` : `${SUPABASE_URL}/functions/v1`;

export type Transaction = Database["public"]["Tables"]["transactions"]["Row"];

// Document repository (file upload/download/delete) — real R2-backed storage
// on the Cloudflare backend, blob-URL stand-in everywhere else (mock, or the
// currently-unreachable real Supabase project, which has no bucket set up).
export const documentsApi = BACKEND === "cloudflare" ? cloudflareDocumentsApi : mockDocumentsApi;