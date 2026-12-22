import { createClient } from "npm:@supabase/supabase-js@2";

/* =====================================================================
   BLACKGLASS — osint-lookup
   Passive/public-record reconnaissance: DNS, RDAP (WHOIS-equivalent),
   certificate-transparency search, derived subdomains, and a
   security.txt check. Every data point here comes from a real lookup
   against a real provider (Deno's resolver, rdap.org, crt.sh, and the
   target's own site for security.txt). If a provider fails or times
   out, that section is marked unavailable with the reason — nothing
   is fabricated or guessed.

   The security.txt fetch is the one request that touches the target
   directly, so it reuses the same SSRF guards as security-scan: every
   hostname (and every redirect hop) is resolved and checked against a
   private/loopback/link-local/cloud-metadata blocklist before use.
   Same disclosed limitation: no socket-level IP pinning in Deno's
   global fetch, so there is a narrow DNS-rebinding TOCTOU window.
   ===================================================================== */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;
const MAX_BODY_BYTES = 500_000;
const MAX_RUN_MS = 25_000;
const MAX_SUBDOMAIN_PROBES = 30; // cap live-resolution probes from CT-derived names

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

/* ---------------------- SSRF guards (same as security-scan) ---------------------- */

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) return null;
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}
function inCidr4(ip: string, cidr: string): boolean {
  const [base, bitsStr] = cidr.split("/");
  const bits = Number(bitsStr);
  const ipInt = ipv4ToInt(ip), baseInt = ipv4ToInt(base);
  if (ipInt === null || baseInt === null) return false;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}
const BLOCKED_V4 = [
  "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16",
  "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24", "192.168.0.0/16",
  "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/4", "240.0.0.0/4",
  "169.254.169.254/32",
];
function isBlockedV4(ip: string): boolean { return BLOCKED_V4.some((c) => inCidr4(ip, c)); }
function isBlockedV6(ip: string): boolean {
  const low = ip.toLowerCase();
  if (low === "::1" || low === "::") return true;
  if (low.startsWith("fe80:") || low.startsWith("fe8") || low.startsWith("fe9") || low.startsWith("fea") || low.startsWith("feb")) return true;
  if (low.startsWith("fc") || low.startsWith("fd")) return true;
  if (low.startsWith("::ffff:")) { const v4 = low.slice(7); return isBlockedV4(v4); }
  return false;
}

type Verdict = { ok: true; ips: string[] } | { ok: false; reason: string };

async function resolveAndCheck(hostname: string): Promise<Verdict> {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    return isBlockedV4(hostname) ? { ok: false, reason: "That address is not allowed." } : { ok: true, ips: [hostname] };
  }
  try {
    const [v4, v6] = await Promise.allSettled([
      Deno.resolveDns(hostname, "A"),
      Deno.resolveDns(hostname, "AAAA"),
    ]);
    const ips: string[] = [];
    if (v4.status === "fulfilled") ips.push(...v4.value);
    if (v6.status === "fulfilled") ips.push(...v6.value);
    if (ips.length === 0) return { ok: false, reason: "Could not resolve the hostname." };
    for (const ip of ips) {
      if (ip.includes(":") ? isBlockedV6(ip) : isBlockedV4(ip)) {
        return { ok: false, reason: `Resolves to a non-public address (${ip}).` };
      }
    }
    return { ok: true, ips };
  } catch {
    return { ok: false, reason: "Could not resolve the hostname." };
  }
}

async function safeFetch(startUrl: string, init: RequestInit = {}): Promise<{ res: Response; finalUrl: string } | { error: string }> {
  let current = startUrl;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    let u: URL;
    try { u = new URL(current); } catch { return { error: "Invalid URL." }; }
    if (!["http:", "https:"].includes(u.protocol)) return { error: "Only http:// and https:// are allowed." };
    if (u.hostname === "localhost" || u.hostname.endsWith(".localhost") || u.hostname.endsWith(".local")) {
      return { error: "Local hostnames are not allowed." };
    }
    if (isSelfHost(u.hostname)) return { error: "BLACKGLASS's own infrastructure can't be targeted through this tool." };
    const dns = await resolveAndCheck(u.hostname);
    if (!dns.ok) return { error: dns.reason };

    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(current, { ...init, redirect: "manual", signal: ctrl.signal, headers: { "User-Agent": "BLACKGLASS-OSINT/1.0 (+authorized-security-assessment)", ...(init.headers ?? {}) } });
    } catch (e) {
      clearTimeout(t);
      return { error: `Could not reach the target (${(e as Error).message || "network error"}).` };
    }
    clearTimeout(t);

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get("location");
      if (!loc) return { error: "Server sent a redirect with no destination." };
      current = new URL(loc, current).toString();
      continue;
    }
    return { res, finalUrl: current };
  }
  return { error: "Too many redirects." };
}

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  let total = 0; const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) { try { await reader.cancel(); } catch { /* ignore */ } break; }
    chunks.push(value);
  }
  const buf = new Uint8Array(total > MAX_BODY_BYTES ? MAX_BODY_BYTES : total);
  let off = 0;
  for (const c of chunks) { const n = Math.min(c.byteLength, buf.length - off); buf.set(c.subarray(0, n), off); off += n; if (off >= buf.length) break; }
  return new TextDecoder().decode(buf);
}

/* ---------------------- domain validation ---------------------- */

// Our own infrastructure — never a valid recon target (see security-scan's
// SELF_HOSTS for the matching rationale).
const SELF_HOSTS = ["hassanchabri.github.io", "kvnzcqtkkguuftrirsew.supabase.co"];
function isSelfHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return SELF_HOSTS.some((s) => h === s || h.endsWith("." + s));
}

function normalizeDomain(raw: string): { ok: true; domain: string } | { ok: false; reason: string } {
  let s = raw.trim().toLowerCase();
  if (!s) return { ok: false, reason: "Enter a domain." };
  // allow pasting a full URL
  if (/^https?:\/\//i.test(s)) {
    try { s = new URL(s).hostname; } catch { return { ok: false, reason: "That is not a valid domain or URL." }; }
  }
  s = s.replace(/\.$/, ""); // trailing dot
  if (/^\d+\.\d+\.\d+\.\d+$/.test(s) || s.includes(":")) return { ok: false, reason: "Enter a domain name, not an IP address." };
  if (s === "localhost" || s.endsWith(".localhost") || s.endsWith(".local")) return { ok: false, reason: "Local hostnames are not allowed." };
  if (isSelfHost(s)) return { ok: false, reason: "BLACKGLASS's own infrastructure can't be targeted through this tool." };
  if (!/^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/.test(s)) {
    return { ok: false, reason: "That doesn't look like a valid domain (e.g. example.com)." };
  }
  return { ok: true, domain: s };
}

/* ---------------------- lookup sections ---------------------- */

type Section<T> = { status: "ok" | "unavailable"; reason?: string; data?: T };

async function lookupDns(domain: string, log: (m: string) => void): Promise<Section<Record<string, string[]>>> {
  const types: Deno.RecordType[] = ["A", "AAAA", "MX", "NS", "TXT", "CAA", "SOA"];
  const out: Record<string, string[]> = {};
  const results = await Promise.allSettled(types.map((t) => Deno.resolveDns(domain, t)));
  results.forEach((r, i) => {
    const t = types[i];
    if (r.status === "fulfilled") {
      out[t] = r.value.map((v) => typeof v === "string" ? v : JSON.stringify(v));
      log(`DNS ${t}: ${out[t].length} record(s)`);
    } else {
      log(`DNS ${t}: none`);
    }
  });
  if (!out.A && !out.AAAA) return { status: "unavailable", reason: "This domain does not resolve.", data: out };
  return { status: "ok", data: out };
}

async function lookupRdap(domain: string, log: (m: string) => void): Promise<Section<Record<string, unknown>>> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, { signal: ctrl.signal, headers: { "Accept": "application/rdap+json" } });
    } finally { clearTimeout(t); }
    if (res.status === 404) { log("RDAP: no record found"); return { status: "unavailable", reason: "No RDAP record found for this domain (registry may not support RDAP)." }; }
    if (!res.ok) { log(`RDAP: HTTP ${res.status}`); return { status: "unavailable", reason: `RDAP lookup returned HTTP ${res.status}.` }; }
    const j = await res.json();
    const events: Array<{ eventAction: string; eventDate: string }> = Array.isArray(j.events) ? j.events : [];
    const findEvent = (a: string) => events.find((e) => e.eventAction === a)?.eventDate ?? null;
    const registrarEntity = (Array.isArray(j.entities) ? j.entities : []).find((e: { roles?: string[] }) => (e.roles || []).includes("registrar"));
    let registrarName: string | null = null;
    if (registrarEntity?.vcardArray?.[1]) {
      const fn = registrarEntity.vcardArray[1].find((v: unknown[]) => v[0] === "fn");
      registrarName = fn ? fn[3] : null;
    }
    const nameservers = (Array.isArray(j.nameservers) ? j.nameservers : []).map((n: { ldhName?: string }) => n.ldhName).filter(Boolean);
    const out = {
      registrar: registrarName,
      registered: findEvent("registration"),
      last_changed: findEvent("last changed"),
      expires: findEvent("expiration"),
      status: Array.isArray(j.status) ? j.status : [],
      nameservers,
    };
    log("RDAP: record found");
    return { status: "ok", data: out };
  } catch (e) {
    log(`RDAP: failed (${(e as Error).message})`);
    return { status: "unavailable", reason: "RDAP lookup failed or timed out." };
  }
}

async function lookupCertsAndSubdomains(domain: string, log: (m: string) => void): Promise<{ certs: Section<{ count: number }>; subdomains: Section<Array<{ name: string; resolved: boolean }>> }> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12_000);
    let res: Response;
    try {
      res = await fetch(`https://crt.sh/?q=${encodeURIComponent("%." + domain)}&output=json`, { signal: ctrl.signal, headers: { "Accept": "application/json" } });
    } finally { clearTimeout(t); }
    if (!res.ok) {
      log(`Certificate transparency: HTTP ${res.status}`);
      return { certs: { status: "unavailable", reason: `crt.sh returned HTTP ${res.status}.` }, subdomains: { status: "unavailable", reason: "Certificate transparency lookup failed, so subdomains could not be derived from it." } };
    }
    const text = await res.text();
    let rows: Array<{ name_value?: string }>;
    try { rows = JSON.parse(text); } catch { log("Certificate transparency: unparsable response"); return { certs: { status: "unavailable", reason: "crt.sh returned an unexpected response." }, subdomains: { status: "unavailable", reason: "Could not parse certificate transparency data." } }; }

    log(`Certificate transparency: ${rows.length} certificate record(s)`);
    const names = new Set<string>();
    for (const r of rows) {
      for (const line of (r.name_value || "").split("\n")) {
        let n = line.trim().toLowerCase().replace(/^\*\./, "");
        if (n && (n === domain || n.endsWith("." + domain))) names.add(n);
      }
    }
    const allNames = [...names].sort();
    const toProbe = allNames.slice(0, MAX_SUBDOMAIN_PROBES);
    const probed = await Promise.all(toProbe.map(async (n) => {
      try { await Deno.resolveDns(n, "A"); return { name: n, resolved: true }; }
      catch { try { await Deno.resolveDns(n, "AAAA"); return { name: n, resolved: true }; } catch { return { name: n, resolved: false }; } }
    }));
    const rest = allNames.slice(MAX_SUBDOMAIN_PROBES).map((n) => ({ name: n, resolved: null as unknown as boolean }));
    log(`Subdomains: ${allNames.length} unique name(s) found in certificates, ${probed.filter((p) => p.resolved).length} confirmed resolving`);
    return {
      certs: { status: "ok", data: { count: rows.length } },
      subdomains: { status: "ok", data: [...probed, ...rest] },
    };
  } catch (e) {
    log(`Certificate transparency: failed (${(e as Error).message})`);
    return { certs: { status: "unavailable", reason: "Certificate transparency lookup failed or timed out." }, subdomains: { status: "unavailable", reason: "Certificate transparency lookup failed, so subdomains could not be derived from it." } };
  }
}

async function lookupSecurityContact(domain: string, log: (m: string) => void): Promise<Section<{ url: string; contacts: string[] }>> {
  const candidates = [`https://${domain}/.well-known/security.txt`, `https://${domain}/security.txt`, `http://${domain}/.well-known/security.txt`];
  for (const url of candidates) {
    const r = await safeFetch(url);
    if ("error" in r) { log(`security.txt at ${url} — ${r.error}`); continue; }
    if (r.res.status === 200) {
      const text = await readCapped(r.res);
      const contacts = [...text.matchAll(/^Contact:\s*(.+)$/gim)].map((m) => m[1].trim());
      log(`security.txt found at ${url}`);
      return { status: "ok", data: { url, contacts } };
    }
    log(`security.txt at ${url} — HTTP ${r.res.status}`);
  }
  return { status: "unavailable", reason: "No security.txt file was found (checked /.well-known/security.txt and /security.txt)." };
}

/* ---------------------- main handler ---------------------- */

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return reply(req, { error: "Method not allowed" }, 405);

  const started = Date.now();
  const db = admin();

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(req, { error: "Sign in to continue." }, 401);
  const { data: authData, error: authErr } = await db.auth.getUser(token);
  if (authErr || !authData.user) return reply(req, { error: "Your session has expired. Sign in again." }, 401);
  if (!authData.user.email_confirmed_at) return reply(req, { error: "Verify your email address to continue." }, 403);
  const user = authData.user;
  const { data: ownerId } = await db.rpc("lab_effective_owner", { p_user: user.id });
  const poolUserId: string = ownerId || user.id;

  const body = await req.json().catch(() => null);
  const rawDomain = typeof body?.domain === "string" ? body.domain : "";
  const authorized = body?.authorized === true;

  const norm = normalizeDomain(rawDomain);
  if (!norm.ok) return reply(req, { error: norm.reason }, 400);
  if (!authorized) return reply(req, { error: "Confirm that you own this domain, or are conducting authorized reconnaissance against it." }, 400);

  const { data: can } = await db.rpc("lab_osint_can_run", { p_user: poolUserId });
  const gate = can && can[0];
  if (gate && !gate.allowed) {
    return reply(req, { error: `Please wait ${gate.retry_after_seconds}s before running another lookup.` }, 429);
  }

  const { data: row, error: insErr } = await db.from("lab_osint_lookups").insert({
    user_id: poolUserId, domain: norm.domain, authorized: true, status: "running",
  }).select("id").maybeSingle();
  if (insErr || !row) { console.error(insErr); return reply(req, { error: "Could not start the lookup." }, 500); }

  const logLines: string[] = [];
  const log = (m: string) => logLines.push(`${new Date().toISOString()} ${m}`);

  try {
    log(`Starting OSINT reconnaissance on ${norm.domain}`);

    const [dns, rdap, certsAndSub] = await Promise.all([
      lookupDns(norm.domain, log),
      lookupRdap(norm.domain, log),
      Date.now() - started < MAX_RUN_MS ? lookupCertsAndSubdomains(norm.domain, log) : Promise.resolve({
        certs: { status: "unavailable" as const, reason: "Skipped: time budget exceeded." },
        subdomains: { status: "unavailable" as const, reason: "Skipped: time budget exceeded." },
      }),
    ]);
    const securityContact = Date.now() - started < MAX_RUN_MS
      ? await lookupSecurityContact(norm.domain, log)
      : { status: "unavailable" as const, reason: "Skipped: time budget exceeded." };

    log("Reconnaissance complete");

    await db.from("lab_osint_lookups").update({
      status: "completed",
      dns, rdap, certs: certsAndSub.certs, subdomains: certsAndSub.subdomains, security_contact: securityContact,
      checks_run: logLines, finished_at: new Date().toISOString(),
    }).eq("id", row.id);

    return reply(req, { lookup_id: row.id, status: "completed" });
  } catch (e) {
    console.error("osint lookup failed", e);
    log(`Lookup failed: ${(e as Error).message}`);
    await db.from("lab_osint_lookups").update({
      status: "failed", error: (e as Error).message, checks_run: logLines, finished_at: new Date().toISOString(),
    }).eq("id", row.id);
    return reply(req, { error: (e as Error).message || "The lookup could not be completed." }, 502);
  }
});
