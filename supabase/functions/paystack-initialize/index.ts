import { admin, paystack, preflight, reply, requireUser } from "./lib.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return reply(req, { error: "Method not allowed" }, 405);

  const auth = await requireUser(req);
  if ("error" in auth) return reply(req, { error: auth.error }, auth.status);
  const { user } = auth;

  const body = await req.json().catch(() => null);
  const planId = typeof body?.plan_id === "string" ? body.plan_id : "";
  if (!planId) return reply(req, { error: "Choose a plan." }, 400);

  const db = admin();

  // Price always comes from the database, never from the browser.
  const { data: plan } = await db.from("plans").select("*").eq("id", planId).eq("active", true).maybeSingle();
  if (!plan || plan.price_kobo <= 0) return reply(req, { error: "That plan is not available for purchase." }, 400);

  if (plan.kind === "subscription") {
    const { data: current } = await db.from("subscriptions")
      .select("status, current_period_end, cancel_at_period_end")
      .eq("user_id", user.id).maybeSingle();
    const stillActive = current?.status === "active" &&
      current.current_period_end && new Date(current.current_period_end) > new Date();
    if (stillActive && !current.cancel_at_period_end) {
      return reply(req, {
        error: "You already have an active subscription. Cancel its renewal first, or choose a credit pack.",
        code: "ACTIVE_SUBSCRIPTION_EXISTS",
      }, 409);
    }
  }

  // Light abuse guard: no more than 5 open checkouts in 10 minutes.
  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  const { count } = await db.from("payment_transactions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id).eq("status", "pending").gte("created_at", since);
  if ((count ?? 0) >= 5) return reply(req, { error: "Too many open checkouts. Wait a few minutes and try again." }, 429);

  const appUrl = Deno.env.get("APP_URL");
  if (!appUrl || !Deno.env.get("PAYSTACK_SECRET_KEY")) return reply(req, { error: "Payments are not configured yet." }, 503);
  let callbackUrl: string;
  try {
    const base = appUrl.endsWith("/") ? appUrl : appUrl + "/";
    callbackUrl = new URL("index.html#/workspace/billing", base).toString();
  } catch {
    return reply(req, { error: "The application return URL is not configured correctly." }, 503);
  }

  const reference = `CA_${crypto.randomUUID().replaceAll("-", "")}`;

  const ins = await db.from("payment_transactions").insert({
    user_id: user.id, plan_id: plan.id, reference,
    amount_kobo: plan.price_kobo, currency: plan.currency, status: "pending",
    metadata: { plan_name: plan.name, kind: plan.kind, lab_credit_amount: plan.lab_credit_amount ?? null, billing_interval: plan.billing_interval ?? null },
  });
  if (ins.error) {
    console.error(ins.error);
    return reply(req, { error: "Could not start checkout. Try again." }, 500);
  }

  try {
    const data = await paystack("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        email: user.email,
        amount: plan.price_kobo,
        currency: plan.currency,
        reference,
        callback_url: callbackUrl,
        metadata: { user_id: user.id, plan_id: plan.id },
        ...(plan.paystack_plan_code ? { plan: plan.paystack_plan_code } : {}),
      }),
    });
    return reply(req, { authorization_url: data.authorization_url, reference });
  } catch (e) {
    console.error("initialize failed", e);
    await db.from("payment_transactions")
      .update({ status: "failed", gateway_response: "initialize_failed" })
      .eq("reference", reference);
    return reply(req, { error: "Payments are unavailable right now. Try again shortly." }, 502);
  }
});
