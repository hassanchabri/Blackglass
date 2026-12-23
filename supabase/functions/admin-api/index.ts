import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function admin() {
  return createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}
function appOrigin(): string {
  try { return new URL(Deno.env.get("APP_URL") ?? "").origin; } catch { return ""; }
}
function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowLocal = Deno.env.get("ALLOW_LOCALHOST") === "true" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const ok = origin !== "" && (origin === appOrigin() || allowLocal);
  const h: Record<string, string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (ok) h["Access-Control-Allow-Origin"] = origin;
  return h;
}
function reply(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json" } });
}

async function readJsonCapped(req: Request, maxBytes: number): Promise<any> {
  const reader = req.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Request body too large.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return reply(req, { error: "Method not allowed" }, 405);

  const db = admin();
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(req, { error: "Sign in to continue." }, 401);
  const { data: authData, error: authErr } = await db.auth.getUser(token);
  if (authErr || !authData.user) return reply(req, { error: "Your session has expired. Sign in again." }, 401);

  const { data: prof } = await db.from("profiles").select("is_admin").eq("id", authData.user.id).maybeSingle();
  if (!prof?.is_admin) return reply(req, { error: "Not authorized." }, 403);

  let body: any;
  try { body = await readJsonCapped(req, 32 * 1024); }
  catch { return reply(req, { error: "Request body is invalid or too large." }, 413); }
  const action = body?.action;

  try {
    if (action === "list") {
      const perPage = 200;
      const { data: list, error } = await db.auth.admin.listUsers({ page: 1, perPage });
      if (error) throw error;
      const ids = list.users.map((u) => u.id);
      const [{ data: profiles }, { data: subs }, { data: credits }, { data: scanCounts }] = await Promise.all([
        db.from("profiles").select("id, full_name, is_admin").in("id", ids),
        db.from("subscriptions").select("user_id, plan_id, status, current_period_end, cancel_at_period_end").in("user_id", ids),
        db.from("lab_credits").select("user_id, free_scan_used, paid_credits").in("user_id", ids),
        db.from("lab_scans").select("user_id").in("user_id", ids),
      ]);
      const byId = (arr: any[] | null, key = "user_id") => Object.fromEntries((arr || []).map((r) => [r[key] ?? r.id, r]));
      const profById = byId(profiles, "id");
      const subById = byId(subs);
      const credById = byId(credits);
      const scanCountById: Record<string, number> = {};
      (scanCounts || []).forEach((s: any) => { scanCountById[s.user_id] = (scanCountById[s.user_id] || 0) + 1; });

      const users = list.users.map((u) => ({
        id: u.id, email: u.email, created_at: u.created_at,
        email_confirmed_at: u.email_confirmed_at, last_sign_in_at: u.last_sign_in_at,
        banned: !!u.banned_until && new Date(u.banned_until) > new Date(),
        full_name: profById[u.id]?.full_name ?? null, is_admin: profById[u.id]?.is_admin ?? false,
        plan_id: subById[u.id]?.plan_id ?? "free", sub_status: subById[u.id]?.status ?? null,
        period_end: subById[u.id]?.current_period_end ?? null, cancel_at_period_end: subById[u.id]?.cancel_at_period_end ?? false,
        free_scan_used: credById[u.id]?.free_scan_used ?? false, paid_credits: credById[u.id]?.paid_credits ?? 0,
        scan_count: scanCountById[u.id] || 0,
      }));
      return reply(req, { users });
    }

    if (action === "set_plan") {
      const { user_id, plan_id, days } = body;
      if (!user_id || !plan_id) return reply(req, { error: "Missing user_id or plan_id." }, 400);
      const { data: plan } = await db.from("plans").select("id").eq("id", plan_id).eq("kind", "subscription").maybeSingle();
      if (!plan) return reply(req, { error: "Unknown plan." }, 400);
      const now = new Date();
      const durationDays = Number.isFinite(Number(days)) ? Math.min(3650, Math.max(1, Math.trunc(Number(days)))) : 30;
      const end = plan_id === "free" ? null : new Date(now.getTime() + durationDays * 86400000).toISOString();
      const { error } = await db.from("subscriptions").upsert({
        user_id, plan_id, status: "active", current_period_start: now.toISOString(),
        current_period_end: end, cancel_at_period_end: false,
      }, { onConflict: "user_id" });
      if (error) throw error;
      return reply(req, { ok: true });
    }

    if (action === "adjust_credits") {
      const { user_id, delta } = body;
      if (!user_id || typeof delta !== "number") return reply(req, { error: "Missing user_id or delta." }, 400);
      const { data: cur } = await db.from("lab_credits").select("paid_credits").eq("user_id", user_id).maybeSingle();
      const next = (cur?.paid_credits ?? 0) + delta;
      const { error } = await db.from("lab_credits").upsert({ user_id, paid_credits: next }, { onConflict: "user_id" });
      if (error) throw error;
      return reply(req, { ok: true, paid_credits: next });
    }

    if (action === "reset_free_scan") {
      const { user_id } = body;
      if (!user_id) return reply(req, { error: "Missing user_id." }, 400);
      const { error } = await db.from("lab_credits").upsert({ user_id, free_scan_used: false }, { onConflict: "user_id" });
      if (error) throw error;
      return reply(req, { ok: true });
    }

    if (action === "set_banned") {
      const { user_id, banned } = body;
      if (!user_id) return reply(req, { error: "Missing user_id." }, 400);
      const { error } = await db.auth.admin.updateUserById(user_id, { ban_duration: banned ? "876000h" : "none" });
      if (error) throw error;
      return reply(req, { ok: true });
    }

    if (action === "verify_email_manually") {
      const { user_id } = body;
      if (!user_id) return reply(req, { error: "Missing user_id." }, 400);
      const { error } = await db.auth.admin.updateUserById(user_id, { email_confirm: true });
      if (error) throw error;
      return reply(req, { ok: true });
    }

    return reply(req, { error: "Unknown action." }, 400);
  } catch (e) {
    console.error("admin-api failed", action, e);
    return reply(req, { error: (e as Error).message || "Something went wrong." }, 500);
  }
});
