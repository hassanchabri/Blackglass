import { createClient } from "npm:@supabase/supabase-js@2";

/* =====================================================================
   BLACKGLASS — api
   Public, API-key-authenticated endpoint for programmatic access:
   trigger a scan, list scans, and fetch a scan's findings. Authenticated
   by a bearer API key (format bgk_...), never a user session — the raw
   key is hashed (sha256) and looked up in lab_api_keys; nothing about
   the raw key is ever stored anywhere. Scans triggered here go through
   the same security-scan function (its SSRF guards, credit gating, and
   webhook delivery) as the dashboard and the scheduler — this is a thin,
   authenticated front door, not a second scanning implementation.
   ===================================================================== */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function admin() {
  return createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}
function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    },
  });
}

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return reply("ok");
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const db = admin();
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token || !token.startsWith("bgk_")) return reply({ error: "Missing or invalid API key. Send it as: Authorization: Bearer bgk_..." }, 401);

  const hash = await sha256Hex(token);
  const { data: keyRow } = await db.from("lab_api_keys").select("id,user_id,revoked").eq("key_hash", hash).maybeSingle();
  if (!keyRow || keyRow.revoked) return reply({ error: "Invalid or revoked API key." }, 401);
  const poolUserId: string = keyRow.user_id;
  await db.from("lab_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", keyRow.id);

  const body = await req.json().catch(() => null);
  const action = typeof body?.action === "string" ? body.action : "";

  try {
    if (action === "scan") {
      const url = typeof body?.url === "string" ? body.url.trim() : "";
      const profile = ["passive", "standard", "advanced"].includes(body?.profile) ? body.profile : "passive";
      const label = typeof body?.label === "string" ? body.label.slice(0, 120) : null;
      const authorized = body?.authorized === true;
      if (!url) return reply({ error: "Provide a url to scan." }, 400);
      if (!authorized) {
        return reply({ error: "Set authorized: true to confirm you own this target, or have explicit written authorization to test it." }, 400);
      }

      const { data: secretRow } = await db.schema("private").from("cron_secrets").select("value").eq("name", "scheduled_scan_runner").maybeSingle();
      const res = await fetch(`${SUPABASE_URL}/functions/v1/security-scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-service-secret": secretRow?.value ?? "" },
        body: JSON.stringify({ url, profile, label, authorized: true, on_behalf_of: poolUserId }),
      });
      const json = await res.json().catch(() => ({}));
      return reply(json, res.status);
    }

    if (action === "list_scans") {
      const limit = Math.min(Number(body?.limit) || 20, 100);
      const { data, error } = await db.from("lab_scans")
        .select("id,status,profile,credits_charged,started_at,finished_at,lab_targets(url,label)")
        .eq("user_id", poolUserId).order("started_at", { ascending: false }).limit(limit);
      if (error) { console.error(error); return reply({ error: "Could not list scans." }, 500); }
      return reply({ scans: data });
    }

    if (action === "get_scan") {
      const scanId = typeof body?.scan_id === "string" ? body.scan_id : "";
      if (!scanId) return reply({ error: "Provide a scan_id." }, 400);
      const { data: scan, error: sErr } = await db.from("lab_scans")
        .select("id,status,profile,credits_charged,started_at,finished_at,error,lab_targets(url,label)")
        .eq("id", scanId).eq("user_id", poolUserId).maybeSingle();
      if (sErr || !scan) return reply({ error: "Scan not found." }, 404);
      const { data: findings } = await db.from("lab_findings").select("*").eq("scan_id", scanId).order("created_at", { ascending: false });
      return reply({ scan, findings: findings ?? [] });
    }

    return reply({ error: "Unknown action. Use one of: scan, list_scans, get_scan." }, 400);
  } catch (e) {
    console.error("api error", e);
    return reply({ error: (e as Error).message || "Something went wrong." }, 500);
  }
});
