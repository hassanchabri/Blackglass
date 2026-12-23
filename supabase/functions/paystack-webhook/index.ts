import { admin, applyVerified, verifyWithPaystack } from "./lib.ts";

async function readTextCapped(req: Request, maxBytes: number): Promise<string> {
  const reader = req.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Webhook payload too large.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}

async function validSignature(raw: string, signature: string, secret: string): Promise<boolean> {
  if (!signature) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" }, false, ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secret) return new Response("Not configured", { status: 503 });

  let raw: string;
  try { raw = await readTextCapped(req, 128 * 1024); }
  catch { return new Response('Payload too large', { status: 413 }); }
  const ok = await validSignature(raw, req.headers.get("x-paystack-signature") ?? "", secret);
  if (!ok) return new Response("Invalid signature", { status: 401 });

  // deno-lint-ignore no-explicit-any
  let evt: any;
  try { evt = JSON.parse(raw); } catch { return new Response("Bad request", { status: 400 }); }

  const type = String(evt.event ?? "");
  const d = evt.data ?? {};
  const db = admin();
  const eventKey = `${type}:${d.id ?? d.reference ?? d.subscription_code ?? d.subscription?.subscription_code ?? crypto.randomUUID()}`;

  const { data: existing } = await db.from("webhook_events")
    .select("id, processed_at").eq("event_key", eventKey).maybeSingle();
  if (existing?.processed_at) return new Response("ok");
  if (!existing) {
    await db.from("webhook_events").insert({ event_key: eventKey, event_type: type, payload: evt });
  }

  try {
    switch (type) {
      case "charge.success": {
        const verified = await verifyWithPaystack(String(d.reference));
        await applyVerified(db, verified);
        break;
      }

      case "subscription.create": {
        const email = String(d.customer?.email ?? "").toLowerCase();
        const { data: prof } = await db.from("profiles").select("id").eq("email", email).maybeSingle();
        const planCode = d.plan?.plan_code;
        if (!prof || !planCode) break;
        const { data: plan } = await db.from("plans").select("id").eq("paystack_plan_code", planCode).maybeSingle();
        if (!plan) break;
        const { data: sub } = await db.from("subscriptions").select("plan_id").eq("user_id", prof.id).maybeSingle();
        if (sub?.plan_id !== plan.id) throw new Error("plan not active yet, retry later");
        await db.from("subscriptions").update({
          provider_subscription_code: d.subscription_code,
          provider_email_token: d.email_token,
          provider_customer_code: d.customer?.customer_code ?? null,
        }).eq("user_id", prof.id);
        break;
      }

      case "subscription.disable":
      case "subscription.not_renew": {
        if (d.subscription_code) {
          await db.from("subscriptions").update({ cancel_at_period_end: true })
            .eq("provider_subscription_code", d.subscription_code);
        }
        break;
      }

      case "invoice.payment_failed": {
        const code = d.subscription?.subscription_code;
        if (code) {
          await db.from("subscriptions").update({ status: "past_due" })
            .eq("provider_subscription_code", code);
        }
        break;
      }

      default:
        break;
    }

    await db.from("webhook_events").update({ processed_at: new Date().toISOString() }).eq("event_key", eventKey);
    return new Response("ok");
  } catch (e) {
    console.error("webhook handler failed", type, e);
    return new Response("Handler error", { status: 500 });
  }
});
