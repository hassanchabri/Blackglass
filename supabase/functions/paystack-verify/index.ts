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
  if (tx.status === "success") return reply(req, { status: "success", plan_id: tx.plan_id });

  try {
    const verified = await verifyWithPaystack(reference);
    const result = await applyVerified(db, verified);
    return reply(req, result);
  } catch (e) {
    console.error("verify failed", e);
    return reply(req, { error: "We could not confirm this payment yet. Try again in a moment." }, 502);
  }
});
