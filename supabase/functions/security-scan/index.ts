import { createClient } from "npm:@supabase/supabase-js@2";

/* =====================================================================
   BLACKGLASS — security-scan
   Runs real, non-destructive checks against an explicitly authorized
   target. SSRF protection is enforced here on the server; the frontend
   checkbox is a UI confirmation only, never the actual gate.

   Known limitation (disclosed, not hidden): Deno's global fetch() does
   not support pinning a connection to a pre-validated IP or a custom
   resolver. We validate the hostname's resolved IPs, and the IPs of
   every redirect hop, immediately before each request — this closes
   the common SSRF paths (localhost, private ranges, cloud metadata,
   DNS that resolves straight to a private IP) but does not fully
   close a TOCTOU DNS-rebinding window between that check and the
   actual TCP connect a few milliseconds later. For a stronger
   guarantee, run this behind a forward proxy that pins the IP at the
   socket layer. This is called out in SETUP.md.
   ===================================================================== */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;
const MAX_BODY_BYTES = 2_000_000; // 2MB cap on anything we read into memory
const MAX_RUN_MS = 25_000; // whole-scan budget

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

/* ---------------------- SSRF guards ---------------------- */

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
  "169.254.169.254/32", // cloud metadata, redundant with /16 above but explicit
];
function isBlockedV4(ip: string): boolean { return BLOCKED_V4.some((c) => inCidr4(ip, c)); }
function isBlockedV6(ip: string): boolean {
  const low = ip.toLowerCase();
  if (low === "::1" || low === "::") return true;
  if (low.startsWith("fe80:") || low.startsWith("fe8") || low.startsWith("fe9") || low.startsWith("fea") || low.startsWith("feb")) return true; // link-local fe80::/10
  if (low.startsWith("fc") || low.startsWith("fd")) return true; // unique local fc00::/7
  if (low.startsWith("::ffff:")) { const v4 = low.slice(7); return isBlockedV4(v4); } // IPv4-mapped
  return false;
}

type Verdict = { ok: true; ips: string[] } | { ok: false; reason: string };

async function resolveAndCheck(hostname: string): Promise<Verdict> {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    return isBlockedV4(hostname) ? { ok: false, reason: "Target IP address is not allowed." } : { ok: true, ips: [hostname] };
  }
  if (hostname.includes(":")) { // literal IPv6 in brackets, already stripped by URL parsing elsewhere
    return isBlockedV6(hostname) ? { ok: false, reason: "Target IP address is not allowed." } : { ok: true, ips: [hostname] };
  }
  try {
    const [v4, v6] = await Promise.allSettled([
      Deno.resolveDns(hostname, "A"),
      Deno.resolveDns(hostname, "AAAA"),
    ]);
    const ips: string[] = [];
    if (v4.status === "fulfilled") ips.push(...v4.value);
    if (v6.status === "fulfilled") ips.push(...v6.value);
    if (ips.length === 0) return { ok: false, reason: "Could not resolve the target hostname." };
    for (const ip of ips) {
      if (ip.includes(":") ? isBlockedV6(ip) : isBlockedV4(ip)) {
        return { ok: false, reason: `Target resolves to a non-public address (${ip}). Scanning internal or local addresses is not allowed.` };
      }
    }
    return { ok: true, ips };
  } catch {
    return { ok: false, reason: "Could not resolve the target hostname." };
  }
}

// Our own infrastructure. Never a valid scan target: scanning it is either
// pointless (it's not a third-party site to assess) or a way to make the
// platform attack itself / its own backend.
const SELF_HOSTS = ["hassanchabri.github.io", "kvnzcqtkkguuftrirsew.supabase.co"]; // this platform's own frontend + backend domains
function isSelfHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return SELF_HOSTS.some((s) => h === s || h.endsWith("." + s));
}

function validateUrlShape(raw: string): { ok: true; url: URL } | { ok: false; reason: string } {
  let u: URL;
  try { u = new URL(raw); } catch { return { ok: false, reason: "That is not a valid URL." }; }
  if (!["http:", "https:"].includes(u.protocol)) return { ok: false, reason: "Only http:// and https:// targets are allowed." };
  if (u.username || u.password) return { ok: false, reason: "URLs with embedded credentials are not allowed." };
  if (!u.hostname) return { ok: false, reason: "That is not a valid URL." };
  if (u.hostname === "localhost" || u.hostname.endsWith(".localhost") || u.hostname.endsWith(".local")) {
    return { ok: false, reason: "Local hostnames are not allowed." };
  }
  if (isSelfHost(u.hostname)) {
    return { ok: false, reason: "BLACKGLASS's own infrastructure can't be scanned through this tool." };
  }
  return { ok: true, url: u };
}

// Validates scheme + resolves + checks every hop manually (redirect: "manual"),
// so each new Location header is re-validated before it is ever fetched.
async function safeFetch(startUrl: string, init: RequestInit = {}): Promise<{ res: Response; finalUrl: string; hops: string[] } | { error: string }> {
  let current = startUrl;
  const hops: string[] = [];
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const shape = validateUrlShape(current);
    if (!shape.ok) return { error: shape.reason };
    const dns = await resolveAndCheck(shape.url.hostname);
    if (!dns.ok) return { error: dns.reason };

    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(current, { ...init, redirect: "manual", signal: ctrl.signal, headers: { "User-Agent": "BLACKGLASS-Scanner/1.0 (+authorized-security-assessment)", ...(init.headers ?? {}) } });
    } catch (e) {
      clearTimeout(t);
      return { error: `Could not reach the target (${(e as Error).message || "network error"}).` };
    }
    clearTimeout(t);

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get("location");
      if (!loc) return { error: "Server sent a redirect with no destination." };
      hops.push(current);
      current = new URL(loc, current).toString();
      continue;
    }
    return { res, finalUrl: current, hops };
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

/* ---------------------- finding helpers ---------------------- */

type Finding = {
  title: string; category: string; severity: "critical" | "high" | "medium" | "low" | "informational";
  confidence: "confirmed" | "probable" | "possible"; affected_endpoint?: string; evidence: string;
  technical_explanation?: string; potential_impact?: string; verification_steps?: string;
  remediation?: string; owasp_reference?: string;
};
const CREDIT_COST: Record<Finding["severity"], number> = { critical: 2, high: 1, medium: 0.75, low: 0.5, informational: 0 };

function parseSetCookies(res: Response): string[] {
  // Deno's Headers merges multiple Set-Cookie into one on .get(); getSetCookie() gives each separately.
  const h = res.headers as Headers & { getSetCookie?: () => string[] };
  if (typeof h.getSetCookie === "function") return h.getSetCookie();
  const one = res.headers.get("set-cookie");
  return one ? [one] : [];
}

function runHeaderChecks(res: Response, url: string, log: (m: string) => void): Finding[] {
  const out: Finding[] = [];
  const h = res.headers;
  log(`Checked HTTP response: ${res.status} ${res.statusText}`);

  if (new URL(url).protocol !== "https:") {
    out.push({
      title: "Site served over plain HTTP", category: "transport", severity: "high", confidence: "confirmed",
      affected_endpoint: url, evidence: `The scanned URL used the http:// scheme and returned ${res.status}.`,
      technical_explanation: "Traffic to this site is not encrypted in transit and can be read or modified by anyone on the network path.",
      potential_impact: "Credentials, session cookies, and page content can be intercepted or tampered with (man-in-the-middle).",
      verification_steps: "Load the site and confirm the browser shows no padlock / an HTTP warning.",
      remediation: "Serve the site over HTTPS and redirect all HTTP requests to HTTPS.",
      owasp_reference: "OWASP ASVS V9: Communications",
    });
  } else if (!h.get("strict-transport-security")) {
    out.push({
      title: "Missing Strict-Transport-Security header", category: "security_headers", severity: "medium", confidence: "confirmed",
      affected_endpoint: url, evidence: "The response over HTTPS did not include a Strict-Transport-Security header.",
      technical_explanation: "Without HSTS, a user's first visit (or any visit after a cleared cache) can be downgraded to HTTP by a network attacker.",
      potential_impact: "Enables SSL-stripping style downgrade attacks on users who type the bare domain.",
      verification_steps: "Inspect response headers with your browser's network tab or `curl -I`.",
      remediation: "Add `Strict-Transport-Security: max-age=31536000; includeSubDomains` once HTTPS is confirmed stable.",
      owasp_reference: "OWASP Secure Headers Project: HSTS",
    });
  }

  const headerChecks: Array<{ name: string; title: string; sev: Finding["severity"]; why: string; fix: string; owasp: string }> = [
    { name: "content-security-policy", title: "Missing Content-Security-Policy header", sev: "medium",
      why: "CSP restricts which sources of scripts, styles and other resources the browser will load, limiting the impact of an XSS flaw if one exists.",
      fix: "Add a Content-Security-Policy header scoped to the resources this site actually needs.", owasp: "OWASP Secure Headers Project: CSP" },
    { name: "x-content-type-options", title: "Missing X-Content-Type-Options header", sev: "low",
      why: "Without `nosniff`, some browsers may try to guess a response's content type, which can enable MIME-confusion attacks.",
      fix: "Add `X-Content-Type-Options: nosniff`.", owasp: "OWASP Secure Headers Project" },
    { name: "x-frame-options", title: "Missing X-Frame-Options header", sev: "low",
      why: "Without this header (or an equivalent frame-ancestors CSP directive), the page may be embeddable in a hidden iframe on another site, enabling clickjacking.",
      fix: "Add `X-Frame-Options: DENY` or a `frame-ancestors` CSP directive.", owasp: "OWASP Cheat Sheet: Clickjacking Defense" },
    { name: "referrer-policy", title: "Missing Referrer-Policy header", sev: "informational",
      why: "Without this header, the full referring URL (which may contain sensitive query parameters) can leak to third-party sites linked from this page.",
      fix: "Add `Referrer-Policy: strict-origin-when-cross-origin` or stricter.", owasp: "OWASP Secure Headers Project" },
  ];
  for (const c of headerChecks) {
    const present = !!h.get(c.name) || (c.name === "content-security-policy" && !!h.get("content-security-policy-report-only"));
    log(`Checked header: ${c.name} — ${present ? "present" : "missing"}`);
    if (!present) {
      out.push({ title: c.title, category: "security_headers", severity: c.sev, confidence: "confirmed",
        affected_endpoint: url, evidence: `Response headers did not include ${c.name}.`, technical_explanation: c.why,
        verification_steps: `Inspect response headers (browser devtools Network tab, or \`curl -I ${url}\`).`, remediation: c.fix, owasp_reference: c.owasp });
    }
  }

  const csp = h.get("content-security-policy") || h.get("content-security-policy-report-only");
  if (csp) {
    const weak: string[] = [];
    if (/(?:script-src|default-src)[^;]*\bunsafe-inline\b/i.test(csp)) weak.push("allows 'unsafe-inline' scripts");
    if (/(?:script-src|default-src)[^;]*\bunsafe-eval\b/i.test(csp)) weak.push("allows 'unsafe-eval'");
    if (/script-src[^;]*(\*|https:)(\s|;|$)/i.test(csp)) weak.push("allows scripts from any host");
    log(`Checked CSP quality — ${weak.length ? weak.join("; ") : "no obvious weaknesses"}`);
    if (weak.length) {
      out.push({
        title: "Content-Security-Policy present but weak", category: "security_headers", severity: "low", confidence: "confirmed",
        affected_endpoint: url, evidence: `Policy ${weak.join(", ")}. Raw policy (truncated): ${csp.slice(0, 300)}`,
        technical_explanation: "A CSP that allows unsafe-inline, unsafe-eval, or overly broad script sources provides little real protection against XSS, since it permits the exact kind of script execution CSP exists to prevent.",
        potential_impact: "If any XSS-style injection point exists elsewhere, this policy would not stop the injected script from running.",
        remediation: "Avoid 'unsafe-inline' and 'unsafe-eval' in script-src; use per-request nonces or hashes for any inline scripts you truly need, and scope allowed hosts narrowly.",
        owasp_reference: "OWASP Secure Headers Project: CSP",
      });
    }
  }

  const server = h.get("server"); const powered = h.get("x-powered-by");
  if (server || powered) {
    log(`Observed technology headers: ${[server, powered].filter(Boolean).join(", ")}`);
    out.push({
      title: "Server software disclosed in response headers", category: "exposure", severity: "informational", confidence: "confirmed",
      affected_endpoint: url, evidence: `${server ? `Server: ${server}. ` : ""}${powered ? `X-Powered-By: ${powered}.` : ""}`.trim(),
      technical_explanation: "Version-specific server banners make it easier for an attacker to look up known vulnerabilities for that exact software version.",
      potential_impact: "Minor reconnaissance aid; not a vulnerability on its own.",
      remediation: "Consider removing or genericizing the Server / X-Powered-By headers at the web server or CDN layer.",
      owasp_reference: "OWASP ASVS V14: Configuration",
    });
  }

  const cookies = parseSetCookies(res);
  for (const c of cookies) {
    const lower = c.toLowerCase();
    const name = c.split("=")[0];
    const issues: string[] = [];
    if (new URL(url).protocol === "https:" && !lower.includes("secure")) issues.push("missing Secure");
    if (!lower.includes("httponly")) issues.push("missing HttpOnly");
    if (!lower.includes("samesite")) issues.push("missing SameSite");
    log(`Checked cookie: ${name} — ${issues.length ? issues.join(", ") : "flags look reasonable"}`);
    if (issues.length) {
      out.push({
        title: `Cookie "${name}" missing security attributes`, category: "cookies", severity: issues.length >= 2 ? "medium" : "low", confidence: "confirmed",
        affected_endpoint: url, evidence: `Set-Cookie for "${name}" is ${issues.join(", ")}.`,
        technical_explanation: "Secure prevents the cookie being sent over plain HTTP; HttpOnly blocks JavaScript access (mitigating session theft via XSS); SameSite restricts cross-site sending (mitigating CSRF).",
        potential_impact: "Depending on which flags are missing: session theft over the network, via script injection, or via cross-site requests.",
        verification_steps: `Inspect the Set-Cookie header for "${name}" in the response.`,
        remediation: "Set Secure, HttpOnly and an explicit SameSite value on session and auth cookies.",
        owasp_reference: "OWASP Session Management Cheat Sheet",
      });
    }
  }
  return out;
}

async function checkPublicFile(base: URL, path: string, log: (m: string) => void): Promise<{ present: boolean; snippet?: string }> {
  const target = new URL(path, base).toString();
  const r = await safeFetch(target);
  if ("error" in r) { log(`Checked ${path} — could not fetch (${r.error})`); return { present: false }; }
  const text = r.res.status === 200 ? await readCapped(r.res) : "";
  log(`Checked ${path} — ${r.res.status}`);
  return { present: r.res.status === 200, snippet: text.slice(0, 500) };
}

async function checkDirectoryListing(base: URL, log: (m: string) => void): Promise<Finding[]> {
  const candidates = ["images/", "uploads/", "files/", "assets/", "backup/", "backups/", ".git/"];
  const found: string[] = [];
  for (const p of candidates) {
    const target = new URL(p, base).toString();
    const r = await safeFetch(target);
    if ("error" in r) continue;
    if (r.res.status === 200) {
      const text = await readCapped(r.res);
      if (/<title>\s*Index of/i.test(text) || /Directory listing for/i.test(text)) found.push(p);
      log(`Checked directory listing at /${p} — ${found.includes(p) ? "listing exposed" : "not exposed"}`);
    } else {
      log(`Checked directory listing at /${p} — ${r.res.status}`);
    }
  }
  if (!found.length) return [];
  return [{
    title: "Directory listing exposed", category: "exposure", severity: "medium", confidence: "confirmed",
    affected_endpoint: base.origin, evidence: `Directory index pages were served for: ${found.map((f) => "/" + f).join(", ")}.`,
    technical_explanation: "The web server is listing directory contents instead of returning a 403/404, exposing file names it would otherwise hide.",
    potential_impact: "Can reveal backup files, source files, or other content not meant to be browsable.",
    verification_steps: `Visit ${found.map((f) => base.origin + "/" + f).join(", ")} directly.`,
    remediation: "Disable directory indexing in the web server configuration (e.g. `Options -Indexes` on Apache, `autoindex off;` on nginx).",
    owasp_reference: "OWASP ASVS V14: Configuration",
  }];
}

const SQL_ERROR_SIGNATURES: RegExp[] = [
  /SQL syntax.*MySQL/i, /Warning.*mysqli?_/i, /valid MySQL result/i,
  /PostgreSQL.*ERROR/i, /pg_query\(\)/i, /unterminated quoted string/i,
  /ORA-\d{5}/i, /Microsoft OLE DB Provider for ODBC Drivers/i, /Unclosed quotation mark/i,
  /SQLite3?::/i, /SQLSTATE\[/i, /System\.Data\.SqlClient/i,
];
const MAX_INJECTION_PARAMS = 5;

// Error-based SQLi + reflected-XSS indicator check, limited to query parameters
// already present in the user-supplied target URL (no form discovery / crawling,
// so the request surface stays bounded to what the user explicitly gave us).
// Uses benign, non-destructive probes (a trailing quote; a unique marker string)
// over GET only. Findings are reported at "possible" confidence — this is a
// signal for the owner to verify, not confirmed exploitation.
async function checkInjectionIndicators(base: URL, deadline: number, log: (m: string) => void): Promise<Finding[]> {
  const out: Finding[] = [];
  const params = [...base.searchParams.keys()].slice(0, MAX_INJECTION_PARAMS);
  if (!params.length) { log("Injection indicators: no query parameters to test"); return out; }

  for (const name of params) {
    if (Date.now() > deadline) { log("Injection indicators: time budget exceeded, stopping early"); break; }
    const original = base.searchParams.get(name) ?? "";

    // --- SQLi probe: append a single quote, look for a database error signature ---
    const sqliUrl = new URL(base.toString());
    sqliUrl.searchParams.set(name, original + "'");
    const sqliRes = await safeFetch(sqliUrl.toString());
    if (!("error" in sqliRes)) {
      const text = await readCapped(sqliRes.res);
      const hit = SQL_ERROR_SIGNATURES.find((re) => re.test(text));
      log(`Checked SQLi indicator on parameter "${name}" — ${hit ? "error signature found" : "no error signature"}`);
      if (hit) {
        out.push({
          title: `Possible SQL injection in parameter "${name}"`, category: "sqli_indicator", severity: "high", confidence: "possible",
          affected_endpoint: sqliUrl.toString(), evidence: `Appending a single quote to "${name}" produced a database error matching ${hit.source}.`,
          technical_explanation: "A database error surfacing in the response after an unescaped quote usually means user input reaches a SQL query without proper parameterization.",
          potential_impact: "Depending on the query, this can allow reading, modifying, or deleting data beyond what the application intends.",
          verification_steps: `Manually request ${sqliUrl.toString()} and inspect the response for database error text. Confirm with a parameterized test, not further exploitation.`,
          remediation: "Use parameterized queries / prepared statements everywhere user input reaches SQL, and return generic error pages in production.",
          owasp_reference: "OWASP Top 10 A03:2021 — Injection",
        });
      }
    } else {
      log(`Checked SQLi indicator on parameter "${name}" — could not fetch (${sqliRes.error})`);
    }
    // --- Reflected-XSS probe: a unique, inert marker string, checked for unescaped reflection ---
    const marker = `bgxss${Math.random().toString(36).slice(2, 8)}`;
    const probe = `"><bgtag ${marker}>`;
    const xssUrl = new URL(base.toString());
    xssUrl.searchParams.set(name, original + probe);
    const xssRes = await safeFetch(xssUrl.toString());
    if (!("error" in xssRes)) {
      const text = await readCapped(xssRes.res);
      const reflected = text.includes(`<bgtag ${marker}>`);
      log(`Checked reflected-XSS indicator on parameter "${name}" — ${reflected ? "unescaped reflection found" : "reflected safely or not reflected"}`);
      if (reflected) {
        out.push({
          title: `Possible reflected XSS in parameter "${name}"`, category: "xss_indicator", severity: "medium", confidence: "possible",
          affected_endpoint: xssUrl.toString(), evidence: `A harmless marker tag submitted in "${name}" was reflected back unescaped (not HTML-encoded) in the response.`,
          technical_explanation: "User input that reaches the page without HTML-encoding can let an attacker inject their own HTML or script into the page as seen by other users.",
          potential_impact: "A crafted link could run attacker-controlled script in a victim's browser in the context of this site (session theft, action forgery, defacement).",
          verification_steps: `Request ${xssUrl.toString()} and view source around the reflected value; confirm it is not HTML-encoded.`,
          remediation: "HTML-encode all user input before rendering it into a page, and add a Content-Security-Policy as defense in depth.",
          owasp_reference: "OWASP Top 10 A03:2021 — Injection (Cross-Site Scripting)",
        });
      }
    } else {
      log(`Checked reflected-XSS indicator on parameter "${name}" — could not fetch (${xssRes.error})`);
    }
  }
  return out;
}

// CORS misconfiguration check: sends an Origin header the target has never
// seen and inspects whether it's reflected back (classic misconfiguration:
// trusting whatever Origin the browser sends instead of an allowlist).
async function checkCorsMisconfig(url: string, log: (m: string) => void): Promise<Finding[]> {
  const probeOrigin = "https://bg-cors-probe.invalid";
  const r = await safeFetch(url, { headers: { Origin: probeOrigin } });
  if ("error" in r) { log(`Checked CORS reflection — could not fetch (${r.error})`); return []; }
  const acao = r.res.headers.get("access-control-allow-origin");
  const acac = (r.res.headers.get("access-control-allow-credentials") || "").toLowerCase() === "true";
  log(`Checked CORS reflection — Access-Control-Allow-Origin: ${acao ?? "(none)"}${acac ? ", credentials allowed" : ""}`);
  if (!acao) return [];
  const reflectsArbitrary = acao === probeOrigin;
  const reflectsAny = acao === "*";
  if (!reflectsArbitrary && !reflectsAny) return [];
  const severity: Finding["severity"] = reflectsArbitrary && acac ? "critical" : reflectsArbitrary ? "high" : acac ? "high" : "medium";
  return [{
    title: reflectsArbitrary ? "CORS policy reflects arbitrary Origin" : "CORS policy allows any Origin (wildcard)",
    category: "cors", severity, confidence: "confirmed", affected_endpoint: url,
    evidence: `Sending Origin: ${probeOrigin} produced Access-Control-Allow-Origin: ${acao}${acac ? " with Access-Control-Allow-Credentials: true" : ""}.`,
    technical_explanation: reflectsArbitrary
      ? "The server echoes back whatever Origin header it receives instead of checking it against an allowlist, so any website can make cross-origin requests as if it were trusted."
      : "The server allows cross-origin requests from any website (Access-Control-Allow-Origin: *).",
    potential_impact: acac
      ? "Combined with allowing credentials, any website can make authenticated cross-origin requests on behalf of a logged-in visitor and read the response — a serious data-theft risk."
      : "Any website can read responses from this endpoint cross-origin, which may expose data not meant to be public.",
    verification_steps: `Send a request to ${url} with an Origin header you control and inspect Access-Control-Allow-Origin / Access-Control-Allow-Credentials in the response.`,
    remediation: "Validate the Origin header against an explicit allowlist server-side, and never combine Access-Control-Allow-Credentials: true with a reflected or wildcard Access-Control-Allow-Origin.",
    owasp_reference: "OWASP Testing Guide: Testing Cross Origin Resource Sharing",
  }];
}

// HTTP TRACE method check: a single, read-only, non-destructive request.
// A server that echoes a TRACE request historically enabled "Cross-Site
// Tracing" (XST), widening the impact of any XSS flaw by reading
// HttpOnly cookies. Low severity on its own, but cheap and standard to check.
async function checkHttpMethods(url: string, log: (m: string) => void): Promise<Finding[]> {
  const r = await safeFetch(url, { method: "TRACE" });
  if ("error" in r) { log(`Checked HTTP TRACE method — could not test (${r.error})`); return []; }
  log(`Checked HTTP TRACE method — server responded ${r.res.status}`);
  if (r.res.status >= 200 && r.res.status < 300) {
    return [{
      title: "HTTP TRACE method enabled", category: "http_methods", severity: "low", confidence: "confirmed",
      affected_endpoint: r.finalUrl, evidence: `A TRACE request to this URL returned HTTP ${r.res.status} instead of being rejected.`,
      technical_explanation: "TRACE causes the server to echo the request back verbatim. Combined with a cross-site scripting flaw elsewhere, this historically enabled 'Cross-Site Tracing' (XST) to read cookies marked HttpOnly.",
      potential_impact: "Low on its own, but widens the impact of an XSS vulnerability if one exists, and offers minor reconnaissance value.",
      verification_steps: `Send: curl -X TRACE ${url} -v`,
      remediation: "Disable the TRACE (and TRACK) HTTP method at the web server or load balancer.",
      owasp_reference: "OWASP Testing Guide: Test HTTP Methods",
    }];
  }
  return [];
}

// Inspects only the FIRST hop's status/Location header for a single,
// inert, unresolvable probe domain — deliberately does NOT follow the
// redirect (the probe domain doesn't exist), so this never actually
// contacts anywhere outside the target.
async function probeRedirectLocation(url: string): Promise<{ status: number; location: string | null } | { error: string }> {
  const shape = validateUrlShape(url);
  if (!shape.ok) return { error: shape.reason };
  const dns = await resolveAndCheck(shape.url.hostname);
  if (!dns.ok) return { error: dns.reason };
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { redirect: "manual", signal: ctrl.signal, headers: { "User-Agent": "BLACKGLASS-Scanner/1.0 (+authorized-security-assessment)" } });
    return { status: res.status, location: res.headers.get("location") };
  } catch (e) {
    return { error: (e as Error).message || "network error" };
  } finally {
    clearTimeout(t);
  }
}

const REDIRECT_PARAM_NAMES = /^(url|redirect|redirect_uri|redirect_url|return|return_to|returnto|next|dest|destination|continue|go|target|out|u)$/i;
const OPEN_REDIRECT_TARGET = "https://bg-redirect-check.invalid/";

// Open-redirect indicator: only triggers on query parameters whose NAME
// suggests they hold a redirect target (bounded, like the injection
// checks above — not a blind test of every parameter). Sets the value to
// an inert, non-existent domain and checks whether the server's raw
// Location header points straight at it.
async function checkOpenRedirect(base: URL, deadline: number, log: (m: string) => void): Promise<Finding[]> {
  const out: Finding[] = [];
  const candidates = [...base.searchParams.keys()].filter((n) => REDIRECT_PARAM_NAMES.test(n)).slice(0, MAX_INJECTION_PARAMS);
  if (!candidates.length) { log("Open-redirect indicator: no redirect-shaped query parameters to test"); return out; }
  for (const name of candidates) {
    if (Date.now() > deadline) { log("Open-redirect indicator: time budget exceeded, stopping early"); break; }
    const orUrl = new URL(base.toString());
    orUrl.searchParams.set(name, OPEN_REDIRECT_TARGET);
    const probe = await probeRedirectLocation(orUrl.toString());
    if ("error" in probe) { log(`Checked open-redirect indicator on parameter "${name}" — could not fetch (${probe.error})`); continue; }
    log(`Checked open-redirect indicator on parameter "${name}" — ${probe.location ? `redirects to ${probe.location}` : "no redirect"}`);
    if (probe.status < 300 || probe.status >= 400 || !probe.location) continue;
    let redirectsExternal = false;
    try { redirectsExternal = new URL(probe.location, orUrl).origin === new URL(OPEN_REDIRECT_TARGET).origin; } catch { /* relative/malformed Location */ }
    if (!redirectsExternal) continue;
    out.push({
      title: `Possible open redirect via parameter "${name}"`, category: "open_redirect", severity: "medium", confidence: "possible",
      affected_endpoint: orUrl.toString(), evidence: `Setting "${name}" to an external test URL produced HTTP ${probe.status} redirecting straight to that same URL.`,
      technical_explanation: "The application redirects to a URL taken directly from user input without validating it against an allowlist of permitted destinations.",
      potential_impact: "Can be used in phishing: a link to this trusted domain silently forwards the victim to an attacker's site.",
      verification_steps: `Request ${orUrl.toString()} and confirm the Location header points directly at the untrusted value.`,
      remediation: "Validate redirect targets against an allowlist of known-safe paths/domains, or use indirect reference IDs instead of raw URLs.",
      owasp_reference: "OWASP Top 10 A01:2021 — Broken Access Control (Unvalidated Redirects)",
    });
  }
  return out;
}

// Passive checks: pure analysis of the HTML already fetched for the main
// request — no extra network calls, so these run on every profile tier
// including passive scans.
function runPassiveContentChecks(html: string, url: string, log: (m: string) => void): Finding[] {
  const out: Finding[] = [];
  if (!html) { log("Passive content checks: no readable body to inspect"); return out; }
  const isHttps = new URL(url).protocol === "https:";

  if (isHttps) {
    const mixed = new Set<string>();
    const re = /\b(?:src|href)\s*=\s*["']http:\/\/[^"'>]+["']/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html))) mixed.add(m[0].replace(/^[a-z]+\s*=\s*["']/i, "").replace(/["']$/, ""));
    log(`Checked mixed content — ${mixed.size} insecure sub-resource reference(s) found`);
    if (mixed.size) {
      out.push({
        title: "Mixed content: insecure (http://) resources on an HTTPS page", category: "mixed_content", severity: "medium", confidence: "confirmed",
        affected_endpoint: url, evidence: `Found ${mixed.size} reference(s) loaded over http://, e.g. ${[...mixed].slice(0, 3).join(", ")}.`,
        technical_explanation: "Resources (scripts, stylesheets, images) loaded over plain HTTP on an HTTPS page can be intercepted and modified in transit by a network attacker, even though the page itself is encrypted.",
        potential_impact: "An attacker on the network path can tamper with these resources — most seriously if any is a script, which gives them code execution in the page.",
        verification_steps: "View page source and search for http:// references, or check the browser console for mixed-content warnings.",
        remediation: "Serve every sub-resource over HTTPS, and add Content-Security-Policy's upgrade-insecure-requests directive as defense in depth.",
        owasp_reference: "OWASP ASVS V9: Communications",
      });
    }
  }

  const scriptRe = /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
  const missingSri = new Set<string>();
  let sm: RegExpExecArray | null;
  while ((sm = scriptRe.exec(html))) {
    const tag = sm[0], src = sm[1];
    let srcUrl: URL;
    try { srcUrl = new URL(src, url); } catch { continue; }
    if (srcUrl.origin === new URL(url).origin) continue; // same-origin scripts aren't the classic supply-chain risk
    if (!/\bintegrity\s*=/i.test(tag)) missingSri.add(srcUrl.toString());
  }
  log(`Checked Subresource Integrity — ${missingSri.size} cross-origin script(s) without integrity`);
  if (missingSri.size) {
    out.push({
      title: "Cross-origin script(s) loaded without Subresource Integrity", category: "sri", severity: "low", confidence: "confirmed",
      affected_endpoint: url, evidence: `${missingSri.size} externally-hosted <script> tag(s) have no integrity attribute, e.g. ${[...missingSri].slice(0, 3).join(", ")}.`,
      technical_explanation: "Without a Subresource Integrity hash, if the third-party host serving this script is ever compromised or its CDN is poisoned, the modified script runs on this site with no detection.",
      potential_impact: "A supply-chain compromise of the external script host would run attacker-controlled JavaScript on every visitor to this page.",
      verification_steps: "View page source and check each cross-origin <script> tag for an integrity=\"sha384-...\" attribute.",
      remediation: "Add a Subresource Integrity hash (and crossorigin attribute) to every externally-hosted script and stylesheet tag.",
      owasp_reference: "OWASP Cheat Sheet: Third Party JavaScript Management",
    });
  }

  if (!isHttps && /<input\b[^>]*\btype\s*=\s*["']password["']/i.test(html)) {
    out.push({
      title: "Password field present on a non-HTTPS page", category: "transport", severity: "high", confidence: "confirmed",
      affected_endpoint: url, evidence: "An <input type=\"password\"> field was found on a page served over plain HTTP.",
      technical_explanation: "Credentials typed into this field can be sent unencrypted, or the page itself could be tampered with in transit to steal them before submission.",
      potential_impact: "Passwords can be intercepted on the network, and modern browsers show explicit \"Not Secure\" warnings on password fields over HTTP.",
      verification_steps: "Load the page and confirm the form (and the page itself) is served over https://.",
      remediation: "Serve any page containing a password field over HTTPS only.",
      owasp_reference: "OWASP ASVS V9: Communications",
    });
  }

  return out;
}

const SKIP_EXTENSIONS = /\.(png|jpe?g|gif|svg|webp|ico|css|js|woff2?|ttf|eot|pdf|zip|mp4|mp3|xml|json)(\?|#|$)/i;
const MAX_CRAWL_CANDIDATES = 40;

// Extracts same-origin links from a page's HTML so standard/advanced scans
// can run their checks (mainly the injection indicators) across more than
// just the one URL the user typed in. Depth is fixed at 1 (links found on
// the homepage only, not links-of-links), and the number of pages actually
// visited is capped separately at crawl time — this stays a small, bounded
// discovery step, not a general-purpose crawler.
function discoverLinks(base: URL, html: string, log: (m: string) => void): string[] {
  const found = new Set<string>();
  const re = /<a\s+[^>]*href\s*=\s*["']([^"'#]+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) && found.size < MAX_CRAWL_CANDIDATES) {
    const raw = m[1].trim();
    if (!raw || /^(mailto:|tel:|javascript:)/i.test(raw)) continue;
    let u: URL;
    try { u = new URL(raw, base); } catch { continue; }
    if (u.origin !== base.origin) continue;
    if (SKIP_EXTENSIONS.test(u.pathname)) continue;
    u.hash = "";
    const key = u.toString();
    if (key !== base.toString()) found.add(key);
  }
  log(`Discovered ${found.size} same-origin link(s) on the homepage`);
  return [...found];
}

/* ---------------------- webhook delivery ---------------------- */

async function hmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Notifies the pool owner's registered webhooks after a scan finishes.
// The destination URL is just as attacker-controllable as a scan target
// (an account could register one pointing at internal infrastructure),
// so delivery reuses safeFetch and gets the exact same SSRF guards as
// scanning itself. Deliveries run in parallel and are bounded by
// safeFetch's own per-request timeout; failures are recorded, not thrown.
async function deliverWebhooks(db: ReturnType<typeof admin>, poolUserId: string, payload: Record<string, unknown>): Promise<void> {
  const { data: hooks } = await db.from("lab_webhooks").select("id,url,secret").eq("user_id", poolUserId).eq("active", true).limit(5);
  if (!hooks || !hooks.length) return;
  const body = JSON.stringify(payload);
  await Promise.all(hooks.map(async (hook: { id: string; url: string; secret: string }) => {
    let status: string;
    try {
      const sig = await hmacHex(hook.secret, body);
      const r = await safeFetch(hook.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-BlackGlass-Signature": `sha256=${sig}`, "User-Agent": "BLACKGLASS-Webhook/1.0" },
        body,
      });
      status = "error" in r ? r.error : `http_${r.res.status}`;
    } catch (e) {
      status = `error: ${(e as Error).message}`;
    }
    await db.from("lab_webhooks").update({ last_delivery_at: new Date().toISOString(), last_status: status }).eq("id", hook.id);
  }));
}

/* ---------------------- main handler ---------------------- */

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return reply(req, { error: "Method not allowed" }, 405);

  const started = Date.now();
  const db = admin();

  const body = await req.json().catch(() => null);

  // Trusted internal path: only scheduled-scan-runner ever sends this header,
  // carrying a secret that lives solely in a private database table (never an
  // env var the browser bundle or any client could see). A cron-triggered run
  // has no end-user session to check, so this bypasses the bearer-token path
  // below entirely and scans on behalf of the pool owner the schedule names.
  const serviceSecret = req.headers.get("x-service-secret");
  let poolUserId: string;
  if (serviceSecret) {
    const { data: secretRow } = await db.schema("private").from("cron_secrets").select("value").eq("name", "scheduled_scan_runner").maybeSingle();
    if (!secretRow || secretRow.value !== serviceSecret) return reply(req, { error: "Unauthorized" }, 401);
    const onBehalf = typeof body?.on_behalf_of === "string" ? body.on_behalf_of : "";
    if (!/^[0-9a-f-]{36}$/i.test(onBehalf)) return reply(req, { error: "Missing on_behalf_of user." }, 400);
    poolUserId = onBehalf;
  } else {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return reply(req, { error: "Sign in to continue." }, 401);
    const { data: authData, error: authErr } = await db.auth.getUser(token);
    if (authErr || !authData.user) return reply(req, { error: "Your session has expired. Sign in again." }, 401);
    if (!authData.user.email_confirmed_at) return reply(req, { error: "Verify your email address to continue." }, 403);
    // A team member's scans draw on and are stored under the team owner's shared pool.
    const { data: ownerId } = await db.rpc("lab_effective_owner", { p_user: authData.user.id });
    poolUserId = ownerId || authData.user.id;
  }

  const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
  const profile = ["passive", "standard", "advanced"].includes(body?.profile) ? body.profile : "passive";
  const authorized = body?.authorized === true;
  const label = typeof body?.label === "string" ? body.label.slice(0, 120) : null;

  if (!rawUrl) return reply(req, { error: "Enter a target URL." }, 400);
  if (!authorized) return reply(req, { error: "Confirm that you own or are authorized to test this target before scanning." }, 400);

  const shape = validateUrlShape(rawUrl);
  if (!shape.ok) return reply(req, { error: shape.reason }, 400);

  const { data: can } = await db.rpc("lab_can_scan", { p_user: poolUserId });
  const status = can && can[0];
  if (!status || !status.allowed) {
    const wait = status?.retry_after_seconds ?? 60;
    return reply(req, { error: `Scanning is free, but please wait ${wait}s between scans so the scanner isn't hammered.` }, 429);
  }

  const { data: target, error: tErr } = await db.from("lab_targets").insert({
    user_id: poolUserId, url: shape.url.toString(), label, authorized: true, authorized_at: new Date().toISOString(),
  }).select("id").maybeSingle();
  if (tErr || !target) {
    console.error(tErr);
    // P0001 here means the lab_targets_bb_scope_check trigger raised a RAISE
    // EXCEPTION because this domain is explicitly out-of-scope under an
    // active Bug Bounty Program — surface that real reason to the user
    // instead of a generic failure.
    const outOfScope = tErr?.code === "P0001";
    return reply(req, { error: outOfScope ? tErr.message : "Could not record the scan target." }, outOfScope ? 403 : 500);
  }

  const { data: scan, error: sErr } = await db.from("lab_scans").insert({
    user_id: poolUserId, target_id: target.id, profile, status: "running",
  }).select("id").maybeSingle();
  if (sErr || !scan) { console.error(sErr); return reply(req, { error: "Could not start the scan." }, 500); }

  const logLines: string[] = [];
  const log = (m: string) => logLines.push(`${new Date().toISOString()} ${m}`);
  const findings: Finding[] = [];

  try {
    log(`Starting ${profile} scan of ${shape.url.toString()}`);
    const dns = await resolveAndCheck(shape.url.hostname);
    if (!dns.ok) throw new Error(dns.reason);
    log(`Resolved target to: ${dns.ips.join(", ")}`);
    await db.from("lab_scans").update({ resolved_ip: dns.ips[0] }).eq("id", scan.id);

    const main = await safeFetch(shape.url.toString());
    if ("error" in main) throw new Error(main.error);
    findings.push(...runHeaderChecks(main.res, main.finalUrl, log));
    const mainText = main.res.status >= 200 && main.res.status < 300 ? await readCapped(main.res) : "";
    if (main.hops.length) {
      log(`Followed ${main.hops.length} redirect(s) to reach final URL`);
      findings.push({
        title: "Request was redirected before reaching final content", category: "transport", severity: "informational", confidence: "confirmed",
        affected_endpoint: shape.url.toString(), evidence: `Redirect chain: ${[...main.hops, main.finalUrl].join(" -> ")}`,
        remediation: "No action needed if the redirect is intentional (e.g. HTTP to HTTPS, or www normalization).",
      });
    }

    findings.push(...runPassiveContentChecks(mainText, main.finalUrl, log));

    const robots = await checkPublicFile(shape.url, "/robots.txt", log);
    if (robots.present) {
      findings.push({
        title: "robots.txt present", category: "reconnaissance", severity: "informational", confidence: "confirmed",
        affected_endpoint: new URL("/robots.txt", shape.url).toString(), evidence: (robots.snippet || "").slice(0, 300) || "File returned 200.",
        technical_explanation: "robots.txt can list paths the site owner would rather search engines not index, which sometimes hints at sensitive areas.",
        remediation: "Review disallowed paths and ensure nothing sensitive is listed (robots.txt is not an access-control mechanism).",
      });
    }
    await checkPublicFile(shape.url, "/sitemap.xml", log);

    if (profile !== "passive") {
      findings.push(...await checkDirectoryListing(shape.url, log));
      findings.push(...await checkCorsMisconfig(main.finalUrl, log));
      findings.push(...await checkHttpMethods(main.finalUrl, log));
      findings.push(...await checkInjectionIndicators(shape.url, started + MAX_RUN_MS, log));
      findings.push(...await checkOpenRedirect(shape.url, started + MAX_RUN_MS, log));

      const CRAWL_CAP = profile === "advanced" ? 10 : 5;
      const crawled: string[] = [];
      if (mainText) {
        const links = discoverLinks(new URL(main.finalUrl), mainText, log);
        for (const link of links) {
          if (crawled.length >= CRAWL_CAP || Date.now() - started > MAX_RUN_MS) break;
          const r = await safeFetch(link);
          if ("error" in r) { log(`Checked page ${link} — could not fetch (${r.error})`); continue; }
          log(`Checked page ${link} — ${r.res.status}`);
          if (r.res.status >= 200 && r.res.status < 400) {
            crawled.push(link);
            findings.push(...await checkInjectionIndicators(new URL(r.finalUrl), started + MAX_RUN_MS, log));
            findings.push(...await checkOpenRedirect(new URL(r.finalUrl), started + MAX_RUN_MS, log));
          }
        }
        if (crawled.length) {
          findings.push({
            title: `Checked ${crawled.length} additional page(s) discovered on the site`, category: "reconnaissance", severity: "informational", confidence: "confirmed",
            affected_endpoint: shape.url.origin, evidence: crawled.join(", "),
            technical_explanation: "Beyond the single URL you scanned, the scanner followed same-origin links found on the homepage and ran the injection-indicator check on each one that had query parameters.",
            remediation: "No action needed — this is a summary of scan coverage, not a finding.",
          });
        }
      }

      const diagPaths = ["phpinfo.php", ".env", "server-status", "wp-config.php.bak", ".git/config"];
      for (const p of diagPaths) {
        if (Date.now() - started > MAX_RUN_MS) break;
        const target2 = new URL(p, shape.url).toString();
        const r = await safeFetch(target2);
        if ("error" in r) continue;
        log(`Checked diagnostic path /${p} — ${r.res.status}`);
        if (r.res.status === 200) {
          findings.push({
            title: `Publicly accessible file: /${p}`, category: "exposure", severity: p.includes("env") || p.includes("config") ? "high" : "medium",
            confidence: "probable", affected_endpoint: target2, evidence: `GET /${p} returned HTTP 200.`,
            technical_explanation: "This path is commonly used for debug info, configuration, or backups and should not be publicly reachable.",
            potential_impact: "May expose configuration, credentials, or internal server information.",
            verification_steps: `Fetch ${target2} directly and inspect the response.`,
            remediation: "Remove the file from the public web root or restrict access to it.",
            owasp_reference: "OWASP ASVS V14: Configuration",
          });
        }
      }
    }

    log(`Scan complete: ${findings.length} finding(s)`);

    const rows = findings.map((f) => ({
      scan_id: scan.id, user_id: poolUserId, title: f.title, category: f.category, severity: f.severity,
      confidence: f.confidence, affected_endpoint: f.affected_endpoint ?? null, evidence: f.evidence,
      technical_explanation: f.technical_explanation ?? null, potential_impact: f.potential_impact ?? null,
      verification_steps: f.verification_steps ?? null, remediation: f.remediation ?? null,
      owasp_reference: f.owasp_reference ?? null, credit_cost: CREDIT_COST[f.severity],
    }));
    if (rows.length) {
      const { error: fErr } = await db.from("lab_findings").insert(rows);
      if (fErr) console.error("findings insert failed", fErr);
    }

    await db.from("lab_scans").update({
      status: "completed", checks_run: logLines, seconds_used: Math.round((Date.now() - started) / 1000), finished_at: new Date().toISOString(),
    }).eq("id", scan.id);

    const { data: bill } = await db.rpc("bill_scan", { p_scan_id: scan.id });
    await deliverWebhooks(db, poolUserId, {
      event: "scan.completed", scan_id: scan.id, url: shape.url.toString(), profile,
      findings_count: findings.length, billed: bill, completed_at: new Date().toISOString(),
    });
    return reply(req, { scan_id: scan.id, status: "completed", findings_count: findings.length, billed: bill });
  } catch (e) {
    console.error("scan failed", e);
    log(`Scan failed: ${(e as Error).message}`);
    await db.from("lab_scans").update({
      status: "failed", error: (e as Error).message, checks_run: logLines, finished_at: new Date().toISOString(),
    }).eq("id", scan.id);
    await deliverWebhooks(db, poolUserId, {
      event: "scan.failed", scan_id: scan.id, url: shape.url.toString(), profile,
      error: (e as Error).message || "The scan could not be completed.", failed_at: new Date().toISOString(),
    });
    return reply(req, { error: (e as Error).message || "The scan could not be completed." }, 502);
  }
});
