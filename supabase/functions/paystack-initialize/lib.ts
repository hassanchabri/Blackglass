import { createClient, SupabaseClient, User } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

export function admin(): SupabaseClient {
  return createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function appOrigin(): string {
  try { return new URL(Deno.env.get("APP_URL") ?? "").origin; } catch { return ""; }
}

export function corsHeaders(req: Request): Record<string, string> {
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

export function reply(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}

export function preflight(req: Request): Response | null {
  return req.method === "OPTIONS" ? new Response("ok", { headers: corsHeaders(req) }) : null;
}

export async function requireUser(
  req: Request,
): Promise<{ user: User } | { status: number; error: string }> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return { status: 401, error: "Sign in to continue." };
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user) return { status: 401, error: "Your session has expired. Sign in again." };
  if (!data.user.email_confirmed_at) return { status: 403, error: "Verify your email address to continue." };
  return { user: data.user };
}

const PAYSTACK = "https://api.paystack.co";

export async function paystack(path: string, init: RequestInit = {}) {
  const key = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!key) throw new Error("PAYSTACK_SECRET_KEY is not configured");
  const res = await fetch(PAYSTACK + path, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.status) {
    console.error("paystack error", path, res.status, json?.message);
    throw new Error(json?.message ?? `Paystack request failed (${res.status})`);
  }
  return json.data;
}

export function disableSubscription(code: string, token: string) {
  return paystack("/subscription/disable", { method: "POST", body: JSON.stringify({ code, token }) });
}

export async function verifyWithPaystack(reference: string) {
  return paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
}

// `d` MUST be data returned by Paystack's verify endpoint, never raw client or webhook input.
export async function applyVerified(
  db: SupabaseClient,
  // deno-lint-ignore no-explicit-any
  d: any,
): Promise<{ status: string; plan_id?: string }> {
  const reference = String(d.reference ?? "");
  if (!reference) return { status: "ignored" };

  let { data: tx } = await db.from("payment_transactions").select("*").eq("reference", reference).maybeSingle();

  if (!tx) {
    if (d.status !== "success") return { status: "ignored" };
    const email = String(d.customer?.email ?? "").toLowerCase();
    const { data: prof } = await db.from("profiles").select("id").eq("email", email).maybeSingle();
    const planCode = d.plan?.plan_code;
    let planId: string | undefined;
    if (planCode) {
      const { data: p } = await db.from("plans").select("id").eq("paystack_plan_code", planCode).maybeSingle();
      planId = p?.id;
    }
    if (!prof || !planId) {
      console.error("unmatched charge", reference);
      return { status: "unmatched" };
    }
    const ins = await db.from("payment_transactions").insert({
      user_id: prof.id, plan_id: planId, reference,
      amount_kobo: d.amount, currency: d.currency, status: "pending",
    }).select("*").maybeSingle();
    tx = ins.data;
    if (!tx) {
      tx = (await db.from("payment_transactions").select("*").eq("reference", reference).maybeSingle()).data;
    }
    if (!tx) return { status: "unmatched" };
  }

  if (d.status !== "success") {
    const map: Record<string, string> = { failed: "failed", abandoned: "abandoned", reversed: "failed" };
    const next = map[String(d.status)];
    if (next) {
      await db.from("payment_transactions")
        .update({ status: next, gateway_response: d.gateway_response ?? null })
        .eq("id", tx.id).eq("status", "pending");
    }
    return { status: next ?? "pending" };
  }

  // Which settlement path depends on what kind of plan this transaction paid for.
  const { data: plan } = await db.from("plans").select("id, kind").eq("id", tx.plan_id).maybeSingle();

  if (plan?.kind === "lab_credits") {
    // The database function verifies the provider amount/currency and applies
    // the credit + billing record atomically. It is safe to retry if a prior
    // verification succeeded at Paystack but settlement did not complete.
    const { data: result, error } = await db.rpc("fulfill_lab_credit_purchase_verified", {
      p_reference: reference,
      p_amount_kobo: Number.isSafeInteger(d.amount) ? d.amount : null,
      p_currency: String(d.currency ?? ""),
      p_channel: d.channel ?? null,
      p_paid_at: d.paid_at ?? null,
      p_gateway_response: d.gateway_response ?? null,
    });
    if (error) throw error;
    if (result === "applied" || result === "already_applied") {
      return { status: "success", plan_id: tx.plan_id };
    }
    if (result === "already_processed") {
      return { status: "success", plan_id: tx.plan_id };
    }
    return { status: "failed" };
  }

  if (tx.status === "success") return { status: "success", plan_id: tx.plan_id };

  const { data: before } = await db.from("subscriptions")
    .select("plan_id, provider_subscription_code, provider_email_token")
    .eq("user_id", tx.user_id).maybeSingle();

  const { data: result, error } = await db.rpc("fulfill_payment", {
    p_reference: reference,
    p_amount_kobo: d.amount,
    p_currency: d.currency,
    p_channel: d.channel ?? null,
    p_paid_at: d.paid_at ?? null,
    p_gateway_response: d.gateway_response ?? null,
    p_customer_code: d.customer?.customer_code ?? null,
  });
  if (error) throw error;

  if (result === "fulfilled") {
    if (before?.provider_subscription_code && before.provider_email_token && before.plan_id !== tx.plan_id) {
      try { await disableSubscription(before.provider_subscription_code, before.provider_email_token); }
      catch (e) { console.error("could not disable previous subscription", e); }
    }
    return { status: "success", plan_id: tx.plan_id };
  }
  if (result === "already_processed") return { status: "success", plan_id: tx.plan_id };
  return { status: "failed" };
}
