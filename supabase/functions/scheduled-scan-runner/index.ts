import { createClient } from "npm:@supabase/supabase-js@2";

/* =====================================================================
   BLACKGLASS — scheduled-scan-runner
   Triggered on a timer by pg_cron (via pg_net), not by any user request.
   verify_jwt is OFF for this function because there is no end-user
   session to check — the only gate is a shared secret, which lives in
   a private database table (private.cron_secrets) this function's own
   service-role client reads. That value is never put in an env var or
   exposed to the browser or any client code; the cron job itself holds
   the same value only inside its stored SQL, readable only by the
   project owner.

   Each invocation processes a small, bounded batch of due schedules
   (lab_schedules.next_run_at <= now()), runs each one through the real
   security-scan function on the pool owner's behalf, and reschedules
   it. A schedule that has no scan available (out of credits) is
   skipped, not retried early — it just waits for its next slot.
   ===================================================================== */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const MAX_PER_RUN = 10; // bounded batch so one cron tick can't run away

function admin() {
  return createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function nextRun(from: Date, frequency: string, hourUtc: number): Date {
  const next = new Date(from);
  next.setUTCDate(next.getUTCDate() + (frequency === "weekly" ? 7 : 1));
  next.setUTCHours(hourUtc, 0, 0, 0);
  return next;
}

type Schedule = {
  id: string; user_id: string; url: string; label: string | null;
  profile: string; frequency: string; hour_utc: number;
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const db = admin();

  const secret = req.headers.get("x-cron-secret") ?? "";
  const { data: secretRow } = await db.schema("private").from("cron_secrets").select("value").eq("name", "scheduled_scan_runner").maybeSingle();
  if (!secret || !secretRow || secretRow.value !== secret) return reply({ error: "Unauthorized" }, 401);

  const now = new Date();
  const { data: due, error: dueErr } = await db.from("lab_schedules")
    .select("id,user_id,url,label,profile,frequency,hour_utc")
    .eq("active", true)
    .lte("next_run_at", now.toISOString())
    .order("next_run_at", { ascending: true })
    .limit(MAX_PER_RUN);
  if (dueErr) { console.error(dueErr); return reply({ error: "Could not load due schedules." }, 500); }

  const results: Array<{ id: string; ok: boolean; detail: string }> = [];

  for (const s of (due ?? []) as Schedule[]) {
    const reschedule = (status: string) =>
      db.from("lab_schedules").update({
        last_run_at: now.toISOString(), last_status: status,
        next_run_at: nextRun(now, s.frequency, s.hour_utc).toISOString(),
      }).eq("id", s.id);

    try {
      const { data: can } = await db.rpc("lab_can_scan", { p_user: s.user_id });
      const status = can && can[0];
      if (!status || !status.allowed) {
        await reschedule("skipped_no_credits");
        results.push({ id: s.id, ok: false, detail: "no credits available" });
        continue;
      }

      const res = await fetch(`${SUPABASE_URL}/functions/v1/security-scan`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${ANON_KEY}`,
          "apikey": ANON_KEY,
          "x-service-secret": secret,
        },
        body: JSON.stringify({ url: s.url, profile: s.profile, authorized: true, label: s.label, on_behalf_of: s.user_id }),
      });
      const json = await res.json().catch(() => ({} as Record<string, unknown>));
      const ok = res.ok && !json.error;

      await reschedule(ok ? "completed" : (typeof json.error === "string" ? json.error : `http_${res.status}`));
      results.push({ id: s.id, ok, detail: ok ? `scan ${json.scan_id}` : (typeof json.error === "string" ? json.error : `http_${res.status}`) });
    } catch (e) {
      await reschedule(`error: ${(e as Error).message}`);
      results.push({ id: s.id, ok: false, detail: (e as Error).message });
    }
  }

  return reply({ processed: results.length, results });
});
