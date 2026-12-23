import { admin, applyVerified, preflight, reply, requireUser, verifyWithPaystack } from "./lib.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return reply(req, { error: "Method not allowed" }, 405);

  const auth = await requireUser(req);
  if ("error" in auth) return reply(req, { error: auth.error }, auth.status);

  const body = await req.json().catch(() => null);
  const reference = typeof body?.reference === "string" ? body.reference.slice(0, 100) : "";
  if (!reference) return reply(req, { error: "Missing payment reference." }, 400);

  const db = admin();

  const { data: tx } = await db.from("payment_transactions")
    .select("id, status, plan_id")
    .eq("reference", reference).eq("user_id", auth.user.id).maybeSingle();
  if (!tx) return reply(req, { error: "Payment not found." }, 404);
  const { data: reservation, error: rateError } = await db.rpc("lab_reserve_payment_verify", { p_user: auth.user.id });
  if (rateError) {
    console.error("payment verification rate limit failed", rateError);
    return reply(req, { error: "Payment verification is temporarily unavailable." }, 503);
  }
  const rate = reservation?.[0];
  if (!rate || !rate.allowed) {
    return reply(req, { error: `Please wait ${rate?.retry_after_seconds ?? 3} second(s) before checking this payment again.` }, 429);
  }

  try {
    const verified = await verifyWithPaystack(reference);
    const result = await applyVerified(db, verified);
    return reply(req, result);
  } catch (e) {
    console.error("verify failed", e);
    return reply(req, { error: "We could not confirm this payment yet. Try again in a moment." }, 502);
  }
});
