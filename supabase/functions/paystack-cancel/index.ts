import { admin, disableSubscription, preflight, reply, requireUser } from "./lib.ts";

// Cancelling never removes access early: the user keeps their plan until current_period_end.

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return reply(req, { error: "Method not allowed" }, 405);

  const auth = await requireUser(req);
  if ("error" in auth) return reply(req, { error: auth.error }, auth.status);

  const body = await req.json().catch(() => null);
  const action = body?.action === "resume" ? "resume" : "cancel";

  const db = admin();
  const { data: sub } = await db.from("subscriptions")
    .select("plan_id, status, current_period_end, cancel_at_period_end, provider_subscription_code, provider_email_token")
    .eq("user_id", auth.user.id).maybeSingle();

  const active = sub && sub.plan_id !== "free" && sub.status === "active" &&
    sub.current_period_end && new Date(sub.current_period_end) > new Date();
  if (!active) return reply(req, { error: "You do not have an active paid plan." }, 400);

  if (action === "resume") {
    if (sub.provider_subscription_code) {
      return reply(req, { error: "This plan auto-renews through Paystack and was stopped there. Subscribe again from the pricing page." }, 400);
    }
    await db.from("subscriptions").update({ cancel_at_period_end: false }).eq("user_id", auth.user.id);
    return reply(req, { ok: true, cancel_at_period_end: false });
  }

  if (sub.provider_subscription_code && sub.provider_email_token) {
    try {
      await disableSubscription(sub.provider_subscription_code, sub.provider_email_token);
    } catch (e) {
      console.error("disable failed", e);
      return reply(req, { error: "We could not cancel with the payment provider. Try again shortly." }, 502);
    }
  }
  await db.from("subscriptions").update({ cancel_at_period_end: true }).eq("user_id", auth.user.id);
  return reply(req, { ok: true, cancel_at_period_end: true, access_until: sub.current_period_end });
});
