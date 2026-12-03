// Logo upload. On the Cloudflare backend this hits the Worker's dedicated
// /branding/logo endpoint (R2-backed, public GET by business id — see
// cloudflare-migration/workers/api.ts) and returns a stable, cacheable URL
// usable directly as an <img src>. On any other backend (mock, or the
// currently-unreachable real Supabase project) there's no real object
// storage wired up, so this falls back to a transient blob: URL — fine for
// local/dev, just doesn't survive a reload.

const SESSION_KEY = "speedmove_cf_session_v1";

function cloudflareApiBase(): string | null {
  const base = import.meta.env.VITE_CLOUDFLARE_API_URL as string | undefined;
  return base ? base.replace(/\/$/, "") : null;
}

function authToken(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw)?.access_token ?? null) : null;
  } catch {
    return null;
  }
}

export async function uploadLogo(file: File): Promise<{ url: string | null; error: string | null }> {
  const backend = (import.meta.env.VITE_BACKEND as string | undefined) ?? "supabase";
  const base = cloudflareApiBase();

  if (backend === "cloudflare" && base) {
    const form = new FormData();
    form.append("file", file);
    const token = authToken();
    const res = await fetch(`${base}/branding/logo`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { url: null, error: body.error ?? "Logo upload failed" };
    return { url: body.data?.logo_url ?? null, error: null };
  }

  // Dev fallback — no persistent storage behind this backend.
  return { url: URL.createObjectURL(file), error: null };
}
