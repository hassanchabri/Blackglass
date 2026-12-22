(() => {
'use strict';

/* Same project as BLACKGLASS — shared login and plans. */
const CONFIG = {
  SUPABASE_URL: 'https://kvnzcqtkkguuftrirsew.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt2bnpjcXRra2d1dWZ0cmlyc2V3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE2Mzk5MTAsImV4cCI6MjEwNzIxNTkxMH0.vN5ELoWxAtAGDN_4qIPQaQ8mmv4h_G4e5EF4_7MbFt0',
  ACCESS_APP_URL: 'https://hassanchabri.github.io/Nel/',   // BLACKGLASS — where to send users to sign in / buy credits
};

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fdate = d => d ? new Date(d).toLocaleString('en-NG', {day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'}) : '—';
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- icons (inline SVG, inherit color via currentColor) ---------- */
const ICON = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19v2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2.5 12h2.4M19 12h2.4M4.9 19l1.7-1.7M17.4 6.6l1.7-1.7"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.2 12 4l9 7.2"/><path d="M5 9.8V20h14V9.8"/></svg>',
  scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><path d="M12 3.2v3M12 17.8v3M3.2 12h3M17.8 12h3"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4.5 6v6c0 4.6 3.1 7.6 7.5 9 4.4-1.4 7.5-4.4 7.5-9V6L12 3z"/><path d="M12 8v4.2M12 15.2h.01"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.3-4.3"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4.5A2 2 0 0 1 6 3h14v15H6a2 2 0 0 0-2 2V4.5z"/><path d="M20 18v2a2 2 0 0 1-2 2H6"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 3 8l9 5 9-5-9-5z"/><path d="M3 12l9 5 9-5M3 16l9 5 9-5"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.5 6 .8-4.3 4.3 1 6-5.3-2.9-5.3 2.9 1-6-4.3-4.3 6-.8z"/></svg>',
  starFilled: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.5l2.6 5.5 6 .8-4.3 4.3 1 6-5.3-2.9-5.3 2.9 1-6-4.3-4.3 6-.8z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M5.5 15.5h-1a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 4.3c1.6.4 2.8 1.9 2.8 3.7 0 1.8-1.2 3.3-2.8 3.7M19 14.8c2 .6 3.5 2.3 3.5 4.7"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="m11 12 8-8m-3 3 3 3"/></svg>',
  palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.4-.3-.4-.5-.9-.5-1.4 0-1.1.9-2 2-2h2.3A4.2 4.2 0 0 0 21 10c0-3.9-4-7-9-7z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16.5" cy="10.5" r="1"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 13.5a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.2a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1h-.2a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5v-.2a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h.1a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4.5c1.6-1 3.2-1 5 0s3.4 1 5 0v9c-1.6 1-3.2 1-5 0s-3.4-1-5 0"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4.8c0-.4.4-.8 1-.8h4c.6 0 1 .4 1 .8V7"/><path d="M6.5 7 7.3 19.4c.1.9.8 1.6 1.7 1.6h6c.9 0 1.6-.7 1.7-1.6L17.5 7"/></svg>',
};

/* ---------- theme (dark default, light opt-in; persisted per device) ---------- */
function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}
function setTheme(theme) {
  const light = theme === 'light';
  if (light) document.documentElement.setAttribute('data-theme', 'light');
  else document.documentElement.removeAttribute('data-theme');
  try { localStorage.setItem('bg_theme', light ? 'light' : 'dark'); } catch (_) {}
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', light ? '#f1f0ec' : '#121318');
}
function toggleTheme() {
  const next = currentTheme() === 'light' ? 'dark' : 'light';
  setTheme(next);
  const btn = $('#themeBtn');
  if (btn) {
    btn.innerHTML = next === 'light' ? ICON.moon : ICON.sun;
    btn.setAttribute('aria-label', next === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
  }
}

// Plain-language attack-type classification shown on every finding, so a
// report doesn't just list a technical title — it tells the reader what
// kind of attack this finding actually represents. Keyed by the finding's
// `category` column (set by security-scan). Anything not in this map falls
// back to a generic "Security Weakness" label rather than guessing.
const ATTACK_TYPES = {
  sqli_indicator: { name: 'SQL Injection', tag: 'Injection attack', blurb: 'This is a SQL Injection attack indicator. An attacker sends crafted input through a URL parameter or form field so it gets interpreted as part of a database query instead of plain data — potentially letting them read, change, or delete data the application was never meant to expose.' },
  xss_indicator: { name: 'Cross-Site Scripting (XSS)', tag: 'Injection attack', blurb: 'This is a Cross-Site Scripting (XSS) attack indicator. An attacker gets their own script or HTML to run inside the page as seen by other visitors, because user input is reflected back without being safely encoded — which can be used to steal sessions, deface the page, or act as the victim.' },
  security_headers: { name: 'Missing Browser-Security Controls', tag: 'Weakened defenses', blurb: 'This isn\'t an attack by itself — it\'s a missing browser-level safety control (like CSP, HSTS, or X-Frame-Options) that normally limits how far a successful attack (XSS, clickjacking, downgrade) can go. Its absence makes other attacks more effective if one succeeds.' },
  cookies: { name: 'Insecure Session Cookie', tag: 'Session-hijacking risk', blurb: 'This is a session-cookie weakness. Without the right flags, a session cookie can be stolen over the network, read by injected script, or sent along with a forged cross-site request — any of which can let an attacker act as the logged-in user.' },
  transport: { name: 'Insecure Transport (Man-in-the-Middle risk)', tag: 'Network interception risk', blurb: 'This relates to how data travels between the browser and the server. Without full, enforced encryption, a network attacker positioned between the two (public Wi-Fi, a compromised router) can read or tamper with the traffic — a Man-in-the-Middle attack.' },
  exposure: { name: 'Information Disclosure', tag: 'Reconnaissance aid', blurb: 'This is an information-disclosure finding. Something is publicly reachable that gives an attacker a head start — configuration, software versions, or files that were meant to stay private — making other attacks easier to plan.' },
  reconnaissance: { name: 'Informational / Scan Coverage', tag: 'Informational', blurb: 'This is not a vulnerability — it\'s informational context from reconnaissance, kept in the report so you know exactly what the scanner looked at.' },
  cors: { name: 'CORS Misconfiguration', tag: 'Cross-origin data exposure', blurb: 'This is a Cross-Origin Resource Sharing (CORS) misconfiguration. The server is trusting an Origin it shouldn\'t (reflecting it back, or allowing any origin), which can let another website read responses — or, combined with credentials, act as a logged-in visitor — across origins.' },
  open_redirect: { name: 'Open Redirect', tag: 'Phishing enabler', blurb: 'This is an open-redirect indicator. The application forwards visitors to a URL taken from user input without checking it against an allowlist, so a link to this trusted domain can silently send someone to an attacker-controlled site — a common phishing technique.' },
  mixed_content: { name: 'Mixed Content', tag: 'Network interception risk', blurb: 'This is a mixed-content finding. The page is served over HTTPS but loads some of its own resources (scripts, styles, images) over plain HTTP, so those specific pieces can still be intercepted or tampered with on the network even though the page itself is encrypted.' },
  sri: { name: 'Missing Subresource Integrity', tag: 'Supply-chain risk', blurb: 'This is a supply-chain risk finding. A script is loaded from a third-party host with no integrity check, so if that host is ever compromised, the modified script would run on this site completely undetected.' },
  http_methods: { name: 'Unsafe HTTP Method Enabled', tag: 'Minor exposure', blurb: 'An HTTP method that is normally unnecessary in production (like TRACE) is enabled. On its own this is low severity, but it can widen the impact of other vulnerabilities and offers an attacker a small reconnaissance edge.' },
};
function attackTypeFor(f) {
  return ATTACK_TYPES[f.category] || { name: 'Security Weakness', tag: 'General finding', blurb: 'A specific attack category for this finding was not classified; see the explanation below for details on what was found.' };
}
// Top-of-report summary: exactly which attack types this scan found evidence
// of, and how many times, before the reader gets to the per-finding detail.
function attackSummary(findings) {
  const counts = new Map();
  for (const f of findings) {
    const at = attackTypeFor(f);
    counts.set(at.name, (counts.get(at.name) || 0) + 1);
  }
  if (!counts.size) return '';
  const chips = [...counts.entries()].map(([name, n]) => `<span class="badge" style="background:var(--s2);color:var(--tx);margin:3px 6px 3px 0;display:inline-block">${esc(name)}${n > 1 ? ` &times;${n}` : ''}</span>`).join('');
  return `<div class="box" style="margin-bottom:20px"><div class="k" style="margin-bottom:8px">This scan found evidence of</div>${chips}</div>`;
}

/* ---------- export helpers ---------- */
function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function csvCell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function toCsv(rows, headers) {
  const lines = [headers.map(csvCell).join(',')];
  for (const r of rows) lines.push(headers.map(h => csvCell(r[h])).join(','));
  return lines.join('\r\n');
}
// Minimal RTF writer — Word opens .doc files whose content is RTF regardless
// of extension, so this needs no library and no build step to produce a real
// Word-openable document (as opposed to a CSV, which is spreadsheet-shaped).
function rtfEsc(s) {
  s = String(s ?? '');
  let out = '';
  for (const ch of s) {
    const code = ch.codePointAt(0);
    if (ch === '\\') out += '\\\\';
    else if (ch === '{') out += '\\{';
    else if (ch === '}') out += '\\}';
    else if (ch === '\n') out += '\\par ';
    else if (code > 126) out += `\\u${code}?`;
    else out += ch;
  }
  return out;
}
const STATUS_LABEL = { new: 'Open', confirmed: 'Confirmed', false_positive: 'False Positive', fixed: 'Fixed' };
const PROFILE_METHOD = {
  passive: 'Passive scan: read-only requests only — HTTP response header analysis (including Content-Security-Policy quality, not just presence), cookie security-attribute analysis, transport/TLS-usage check, mixed-content and missing-Subresource-Integrity analysis of the page itself, and a check of publicly exposed robots.txt/sitemap.xml. No requests beyond the single URL provided.',
  standard: 'Standard scan: everything in a passive scan, plus directory-listing checks, common sensitive-file exposure checks (e.g. .env, server-status, backup files), a CORS-misconfiguration check, an HTTP TRACE-method check, error-based SQL Injection indicator testing, inert-marker reflected-XSS indicator testing and open-redirect indicator testing on URL query parameters, and a bounded crawl of up to 5 same-origin pages discovered on the homepage.',
  advanced: 'Advanced scan: everything in a standard scan, with a wider same-origin crawl (up to 10 discovered pages) for broader coverage of the injection-indicator and open-redirect checks.',
};
// Builds a full professional pentest-style report: cover page, executive
// summary, scope, methodology, findings summary, detailed findings (one
// block per finding, matching the standard affected-URL/description/impact/
// evidence/remediation/status layout), a risk assessment, a consolidated
// remediation checklist, and a conclusion.
function scanReportRtf({ branding, target, scan, findings, score }) {
  const brandName = (branding && branding.brand_name) || 'BLACKGLASS';
  const sevOrd = { critical: 0, high: 1, medium: 2, low: 3, informational: 4 };
  const sorted = [...findings].sort((a, b) => sevOrd[a.severity] - sevOrd[b.severity]);
  const counts = new Map();
  for (const f of sorted) { const n = attackTypeFor(f).name; counts.set(n, (counts.get(n) || 0) + 1); }
  const sevCounts = { critical: 0, high: 0, medium: 0, low: 0, informational: 0 };
  for (const f of sorted) sevCounts[f.severity] = (sevCounts[f.severity] || 0) + 1;
  const actionable = sevCounts.critical + sevCounts.high + sevCounts.medium + sevCounts.low;
  const grade = gradeLetter(score);
  const reportDate = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const H1 = (t) => `\\page{\\b\\fs32 ${rtfEsc(t)}\\par}\\par`;

  const parts = [];

  // --- Cover page ---
  parts.push(`\\qc{\\b\\fs48 ${rtfEsc(brandName)}\\par}\\par\\par`);
  parts.push(`{\\b\\fs40 Website Security Assessment Report\\par}\\par`);
  parts.push(`{\\fs28 ${rtfEsc(target.label || target.url)}\\par}`);
  parts.push(`{\\fs22\\i ${rtfEsc(target.url)}\\par}\\par`);
  parts.push(`{\\fs22 Report date: ${rtfEsc(reportDate)}\\par}\\ql`);

  // --- Executive summary ---
  parts.push(H1('Executive Summary'));
  parts.push(`{\\fs22 This report presents the results of an authorized, non-destructive automated website security assessment performed by ${rtfEsc(brandName)} against ${rtfEsc(target.url)} on ${rtfEsc(reportDate)}. `
    + `The assessment identified ${sorted.length} finding${sorted.length === 1 ? '' : 's'} in total`
    + (actionable ? `, of which ${actionable} represent${actionable === 1 ? 's' : ''} an actionable security weakness (${sevCounts.critical} critical, ${sevCounts.high} high, ${sevCounts.medium} medium, ${sevCounts.low} low); the remainder are informational.` : ', all of which are informational - no actionable security weaknesses were identified.')
    + (grade ? ` The target's overall security grade is {\\b ${rtfEsc(grade)}} (${rtfEsc(String(score))}/100).` : '') + `\\par}`);
  parts.push(`\\par{\\fs22 ${sevCounts.critical || sevCounts.high ? 'Findings rated critical or high should be remediated as a priority; see the Risk Assessment and Remediation sections below.' : 'No critical or high-severity issues were identified in this assessment.'}\\par}`);

  // --- Scope ---
  parts.push(H1('Scope'));
  parts.push(`{\\b Target: }${rtfEsc(target.url)}\\par`);
  if (target.label) parts.push(`{\\b Label: }${rtfEsc(target.label)}\\par`);
  if (scan.resolved_ip) parts.push(`{\\b Resolved to: }${rtfEsc(scan.resolved_ip)}\\par`);
  parts.push(`{\\b Assessment type: }${rtfEsc(scan.profile.charAt(0).toUpperCase() + scan.profile.slice(1))} scan\\par`);
  parts.push(`{\\b Scan started: }${rtfEsc(fdate(scan.started_at))}\\par`);
  if (scan.finished_at) parts.push(`{\\b Scan finished: }${rtfEsc(fdate(scan.finished_at))}\\par`);
  parts.push(`\\par{\\fs22\\i This assessment was carried out only after the requester explicitly confirmed ownership of, or written authorization to test, this target. No system, URL, or credential outside of what is listed above was in scope.\\par}`);

  // --- Methodology ---
  parts.push(H1('Methodology'));
  parts.push(`{\\fs22 ${rtfEsc(PROFILE_METHOD[scan.profile] || PROFILE_METHOD.passive)}\\par}`);
  parts.push(`\\par{\\fs22 All checks are read-only or use harmless, inert probes. At no point does ${rtfEsc(brandName)} attempt exploitation, credential/brute-force attacks, data modification, or denial-of-service against the target. Findings based on an inserted probe (SQL injection and XSS indicators) are reported at "possible" confidence and are a signal for manual verification, not confirmed exploitation.\\par}`);

  // --- Findings summary ---
  parts.push(H1(`Findings Summary (${sorted.length})`));
  if (counts.size) {
    parts.push(`{\\b Attack types found: }${[...counts.entries()].map(([name, n]) => `${rtfEsc(name)}${n > 1 ? ` (x${n})` : ''}`).join(', ')}\\par\\par`);
  }
  if (!sorted.length) parts.push('No findings were produced by this scan.\\par');
  for (const f of sorted) {
    parts.push(`\\bullet  {\\b ${rtfEsc(f.title)}} - Severity: ${rtfEsc(f.severity)}, Status: ${rtfEsc(STATUS_LABEL[f.status] || 'Open')}\\par`);
  }

  // --- Detailed findings ---
  parts.push(H1('Detailed Findings'));
  if (!sorted.length) parts.push('No findings were produced by this scan.\\par');
  for (const f of sorted) {
    const at = attackTypeFor(f);
    parts.push(`{\\b\\fs24 ${rtfEsc(f.title)}\\par}`);
    parts.push(`{\\i Attack type: ${rtfEsc(at.name)} (${rtfEsc(at.tag)})  |  Severity: ${rtfEsc(f.severity)}  |  Confidence: ${rtfEsc(f.confidence)}  |  Detected: ${rtfEsc(fdate(f.created_at))}\\par}\\par`);
    parts.push(`{\\b Affected URL}\\par ${rtfEsc(f.affected_endpoint || target.url)}\\par\\par`);
    parts.push(`{\\b Description}\\par ${rtfEsc(f.technical_explanation || at.blurb)}\\par\\par`);
    parts.push(`{\\b Impact}\\par ${rtfEsc(f.potential_impact || 'Not independently assessed beyond the description above.')}\\par\\par`);
    parts.push(`{\\b Evidence}\\par ${rtfEsc(f.evidence)}\\i  (captured as the literal HTTP response data the scanner observed; this automated, non-browser scanner does not take screenshots.)\\i0\\par\\par`);
    parts.push(`{\\b Remediation}\\par ${rtfEsc(f.remediation || 'No remediation required.')}\\par\\par`);
    if (f.owasp_reference) parts.push(`{\\b Reference}\\par ${rtfEsc(f.owasp_reference)}\\par\\par`);
    parts.push(`{\\b Status: }${rtfEsc(STATUS_LABEL[f.status] || 'Open')}\\par`);
    parts.push('\\par\\line\\par');
  }

  // --- Risk assessment ---
  parts.push(H1('Risk Assessment'));
  parts.push(`{\\fs22 Severity breakdown across all findings:\\par}\\par`);
  for (const sev of ['critical', 'high', 'medium', 'low', 'informational']) {
    if (sevCounts[sev]) parts.push(`\\bullet  {\\b ${rtfEsc(sev.charAt(0).toUpperCase() + sev.slice(1))}: }${sevCounts[sev]}\\par`);
  }
  parts.push(`\\par${grade ? `{\\b Overall security grade: ${rtfEsc(grade)} (${rtfEsc(String(score))}/100)\\par}\\par` : ''}`);
  parts.push(`{\\fs22 ${sevCounts.critical ? 'Critical-severity findings indicate an immediate, high-confidence risk and should be treated as the top priority.' : sevCounts.high ? 'High-severity findings represent a significant risk and should be remediated promptly.' : actionable ? 'The issues found are of moderate or low severity; addressing them will meaningfully improve the target\\u8217?s security posture but none represent an immediate critical risk.' : 'No material risk was identified by this assessment.'}\\par}`);

  // --- Remediation (consolidated) ---
  parts.push(H1('Remediation'));
  const remedSeen = new Set(); const remedList = [];
  for (const f of sorted) {
    if (!f.remediation || remedSeen.has(f.remediation)) continue;
    remedSeen.add(f.remediation); remedList.push({ title: f.title, remediation: f.remediation, severity: f.severity });
  }
  if (remedList.length) {
    for (const r of remedList) parts.push(`\\bullet  {\\b ${rtfEsc(r.title)} (${rtfEsc(r.severity)}): }${rtfEsc(r.remediation)}\\par`);
  } else {
    parts.push('No remediation actions are required.\\par');
  }
  parts.push(`\\par{\\fs22\\i It is recommended that this target be re-scanned after remediation to confirm each issue has been resolved.\\par}`);

  // --- Conclusion ---
  parts.push(H1('Conclusion'));
  parts.push(`{\\fs22 ${rtfEsc(target.url)} was assessed by ${rtfEsc(brandName)} on ${rtfEsc(reportDate)} using a${scan.profile === 'advanced' ? 'n' : ''} ${rtfEsc(scan.profile)}-level automated scan. `
    + `${sorted.length ? `${sorted.length} finding${sorted.length === 1 ? ' was' : 's were'} identified` + (actionable ? `, and ${actionable} of them require remediation action as detailed above.` : ', all informational in nature.') : 'No findings were identified.'} `
    + `This report should be treated as a point-in-time automated assessment, not a substitute for a full manual penetration test; it is intended to surface common, well-understood weaknesses quickly and explain each one in plain language so it can be fixed with confidence.\\par}`);

  return `{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0\\fswiss Calibri;}}\\f0\\fs22 ${parts.join('\n')}}`;
}
function slug(s) { return String(s || 'report').toLowerCase().replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'report'; }

/* ---------- schedule helpers ---------- */
function computeNextRun(frequency, dayOfWeek, hourUtc) {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hourUtc, 0, 0));
  if (frequency === 'weekly') {
    const diff = ((dayOfWeek - next.getUTCDay()) + 7) % 7;
    next.setUTCDate(next.getUTCDate() + diff);
    if (next <= now) next.setUTCDate(next.getUTCDate() + 7);
  } else if (next <= now) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.toISOString();
}

/* ---------- scan grade ---------- */
function gradeLetter(score) {
  if (score == null) return null;
  if (score >= 90) return 'A'; if (score >= 75) return 'B'; if (score >= 60) return 'C'; if (score >= 40) return 'D'; return 'F';
}
function gradeBadgeClass(letter) {
  return letter === 'A' || letter === 'B' ? 'low' : letter === 'C' ? 'medium' : letter === 'D' ? 'high' : 'critical';
}
function gradeChip(score) {
  const g = gradeLetter(score);
  if (!g) return '';
  return `<span class="badge ${gradeBadgeClass(g)}" title="Score ${score}/100">${g}</span>`;
}
async function getScoresMap(scanIds) {
  if (!scanIds.length) return {};
  const { data } = await sb.from('lab_scan_scores').select('scan_id,score').in('scan_id', scanIds);
  const map = {}; (data || []).forEach(r => map[r.scan_id] = r.score);
  return map;
}

/* ---------- white-label branding ---------- */
let BRANDING_CACHE = null;
async function getBranding() {
  if (BRANDING_CACHE !== null) return BRANDING_CACHE;
  const { data } = await sb.from('lab_branding').select('brand_name,accent_color,logo_url').maybeSingle();
  BRANDING_CACHE = data || {};
  return BRANDING_CACHE;
}
function brandPrintHead(b) {
  if (!b || (!b.brand_name && !b.logo_url)) return '';
  const accent = esc(b.accent_color || '#1f7986');
  return `<div class="brand-print-head" style="border-bottom-color:${accent}">
    ${b.logo_url ? `<img src="${esc(b.logo_url)}" alt="">` : ''}
    <b style="color:${accent}">${esc(b.brand_name || 'BLACKGLASS')}</b>
   </div>`;
}

const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

const S = { user: null, credits: null };

function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 4200);
}

async function callFn(name, body) {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) {
    let msg = 'Something went wrong. Try again.';
    try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch(_) {}
    return { error: msg };
  }
  if (data && data.error) return { error: data.error };
  return { data };
}

/* ---------- routing ---------- */
function route() {
  const q = new URLSearchParams(location.search);
  return { name: q.get('p') || 'dashboard', q };
}
function go(name, params = {}, replace = false) {
  const q = new URLSearchParams({ p: name, ...params });
  history[replace ? 'replaceState' : 'pushState']({}, '', `${location.pathname}?${q}`);
  render();
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-link]');
  if (a && !(e.metaKey || e.ctrlKey || e.shiftKey)) {
    e.preventDefault();
    const u = new URL(a.href); history.pushState({}, '', u.pathname + u.search); render();
  }
});
window.addEventListener('popstate', render);

/* ---------- shell: fixed top bar (brand or back+title) + fixed bottom tabs ----------
   Only 4 pages get a bottom-nav tab of their own (dashboard, new-scan, history,
   findings) — everything else lives under "More" to keep the bar from being
   overcrowded. The back bar's target is deliberately a fixed parent per page
   (not history.back()), so a refreshed or directly-linked page still has a
   sensible way back. */
const BOTTOM_TABS = [
  ['dashboard', 'Dashboard', ICON.home],
  ['new-scan', 'Scan', ICON.scan],
  ['history', 'History', ICON.clock],
  ['findings', 'Findings', ICON.shield],
  ['more', 'More', ICON.more],
];
const BACK_TARGET = {
  'new-scan': 'dashboard', 'attack-center': 'more', schedules: 'more', history: 'dashboard', findings: 'dashboard',
  'scan-report': 'history', osint: 'more', 'osint-report': 'osint', learn: 'more',
  'learn-module': 'learn', team: 'more', 'api-keys': 'more', branding: 'more',
  settings: 'more', 'accept-invite': 'dashboard', more: 'dashboard',
  payloads: 'more', 'payload-detail': 'payloads',
  'bb-programs': 'more', 'bb-program-detail': 'bb-programs',
  'bb-my-programs': 'more', 'bb-program-edit': 'bb-my-programs',
};
function topbar(activeName, title) {
  const isRoot = activeName === 'dashboard';
  const themeIsLight = currentTheme() === 'light';
  const left = isRoot
    ? `<div class="tb-brand"><i>🛡</i>BLACKGLASS</div>`
    : `<button class="backbtn" id="backBtn" aria-label="Back" data-back="${esc(BACK_TARGET[activeName] || 'dashboard')}">${ICON.back}</button><h1 class="tb-title">${esc(title)}</h1>`;
  return `<header class="topbar">${left}<button class="themebtn" id="themeBtn" aria-label="${themeIsLight ? 'Switch to dark theme' : 'Switch to light theme'}">${themeIsLight ? ICON.moon : ICON.sun}</button></header>`;
}
function bottomNav(activeName) {
  const primary = new Set(['dashboard', 'new-scan', 'history', 'findings']);
  const current = primary.has(activeName) ? activeName : 'more';
  return `<nav class="bottomnav" aria-label="Primary">${BOTTOM_TABS.map(([p, t, ic]) =>
    `<a href="?p=${p}" data-link class="${current === p ? 'active' : ''}" ${current === p ? 'aria-current="page"' : ''}>${ic}<span>${t}</span></a>`).join('')}</nav>`;
}
function shell(activeName, title) {
  return `${topbar(activeName, title)}<main id="main"><div class="wrap"></div></main>${bottomNav(activeName)}`;
}

/* ---------- auth gate ---------- */
async function requireAuth() {
  const { data } = await sb.auth.getSession();
  S.user = (data.session && data.session.user) || null;
  if (!S.user || !S.user.email_confirmed_at) {
    const needsVerify = !!(S.user && !S.user.email_confirmed_at);
    document.title = 'Sign in required | BLACKGLASS';
    $('#app').innerHTML = `<main style="min-height:100vh;display:grid;place-items:center;padding:40px"><div class="box" style="max-width:400px;width:100%;text-align:left">
      <h1 style="font-size:22px;margin-bottom:6px;text-align:center">Sign in to BLACKGLASS</h1>
      <p class="mu" style="margin-bottom:18px;text-align:center">${needsVerify ? 'Verify your email, then sign in again.' : 'Free during beta — one account across BLACKGLASS.'}</p>
      <form id="gate-f">
       <div class="alert er" id="gate-err" hidden style="margin-bottom:14px"></div>
       <div class="field"><label>Email address</label><input id="gate-email" type="email" autocomplete="email" required></div>
       <div class="field"><label>Password</label><input id="gate-pw" type="password" autocomplete="current-password" required></div>
       <button class="btn primary block" type="submit" id="gate-submit">Log in</button>
      </form>
      <p class="mu" style="text-align:center;margin-top:16px;font-size:13px">New here? <a href="${esc(CONFIG.ACCESS_APP_URL)}?p=signup">Create an account</a> &middot; <a href="${esc(CONFIG.ACCESS_APP_URL)}?p=forgot-password">Forgot password?</a></p>
    </div></main>`;
    const f = $('#gate-f'), err = $('#gate-err'), btn = $('#gate-submit');
    f.onsubmit = async (e) => {
      e.preventDefault();
      err.hidden = true;
      const email = $('#gate-email').value.trim().toLowerCase(), pw = $('#gate-pw').value;
      btn.disabled = true; const orig = btn.textContent; btn.textContent = 'Logging in…';
      const { data: res, error } = await sb.auth.signInWithPassword({ email, password: pw });
      btn.disabled = false; btn.textContent = orig;
      if (error) { err.textContent = /invalid/i.test(error.message) ? 'Incorrect email or password.' : (error.message || 'Could not log in.'); err.hidden = false; return; }
      if (!res.user.email_confirmed_at) { err.textContent = 'Verify your email address first — check your inbox.'; err.hidden = false; await sb.auth.signOut(); return; }
      render();
    };
    return false;
  }
  return true;
}

async function getCredits() {
  const { data } = await sb.rpc('my_lab_credits');
  S.credits = (data && data[0]) || { free_scan_used: false, paid_credits: 0 };
  return S.credits;
}

/* ---------- pages ---------- */
const PAGES = {};

PAGES.dashboard = {
  title: 'Dashboard',
  load: async () => {
    const [credits, scans] = await Promise.all([
      getCredits(),
      sb.from('lab_scans').select('id,status,started_at,finished_at,credits_charged,profile,lab_targets(url)').order('started_at', { ascending: false }).limit(5)
    ]);
    const { data: findings } = await sb.from('lab_findings').select('severity');
    const sevCount = { critical: 0, high: 0, medium: 0, low: 0, informational: 0 };
    (findings || []).forEach(f => sevCount[f.severity] = (sevCount[f.severity] || 0) + 1);
    const scores = await getScoresMap((scans.data || []).map(s => s.id));
    return { credits, scans: scans.data || [], sevCount, scores };
  },
  html: ({ credits, scans, sevCount, scores }) => {
    return `<div class="ph"><h1>Discover. Analyze. Secure.</h1><p>Your authorized website security assessments, in one place.</p></div>
    <div class="grid">
     <div class="box c4 stat"><div class="k">Scan availability</div>
       <div class="v" style="font-size:20px">Free &amp; unlimited</div>
       <p class="hint">Free during beta — a short cooldown between scans keeps the scanner from being hammered, nothing more.</p>
       <a class="btn primary block" href="?p=new-scan" data-link style="margin-top:12px">Start a scan</a></div>
     <div class="box c4 stat"><div class="k">Total assessments</div><div class="v">${scans.length ? scans.length : 0}${scans.length === 5 ? '+' : ''}</div><p class="hint">Shown: your most recent scans.</p></div>
     <div class="box c4"><h3 style="margin-bottom:10px">Findings by severity</h3>
       ${['critical','high','medium','low','informational'].map(s => sevCount[s] ? `<div style="display:flex;justify-content:space-between;padding:4px 0"><span class="badge ${s}">${s}</span><span class="mono">${sevCount[s]}</span></div>` : '').join('') || '<p class="hint">No findings yet.</p>'}</div>
     <div class="box c12"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h3 style="margin:0">Recent activity</h3><a href="?p=history" data-link style="font-size:13px">View all</a></div>
      ${scans.length ? `<table class="tbl"><thead><tr><th>Target</th><th>Profile</th><th>Status</th><th>Grade</th><th>Date</th></tr></thead><tbody>
        ${scans.map(s => `<tr class="clk" data-link data-go="scan-report&id=${s.id}"><td class="mono" style="word-break:break-all">${esc((s.lab_targets||{}).url || '—')}</td><td>${esc(s.profile)}</td><td><span class="badge ${s.status}">${esc(s.status)}</span></td><td>${gradeChip(scores[s.id]) || '—'}</td><td>${fdate(s.started_at)}</td></tr>`).join('')}
      </tbody></table>` : '<p class="empty">No scans yet. Start your first one above.</p>'}</div>
    </div>`;
  },
  mount: () => { bindRowLinks(); }
};

function bindRowLinks() {
  document.querySelectorAll('tr[data-go]').forEach(tr => {
    tr.addEventListener('click', () => { const [p, qs] = tr.dataset.go.split('&'); const params = Object.fromEntries(new URLSearchParams(qs)); go(p, params); });
  });
}

PAGES['new-scan'] = {
  title: 'New Scan',
  load: () => getCredits(),
  html: () => {
    return `<div class="ph"><h1>Start a new scan</h1><p>Free and unlimited during beta. Passive scans read public responses only. Standard and Advanced add non-destructive checks for exposure and misconfiguration. Nothing here attempts exploitation, credential theft, or denial of service — and you can't scan BLACKGLASS's own infrastructure.</p></div>
    <div class="box" style="max-width:600px">
     <form id="f">
      <div class="alert er form-error" role="alert" hidden></div>
      <div class="field"><label for="url">Target URL</label><input id="url" name="url" type="text" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://example.com"><div class="err" id="eurl"></div></div>
      <div class="field"><label for="label">Label (optional)</label><input id="label" name="label" type="text" maxlength="120" placeholder="e.g. Staging site"></div>
      <div class="field"><label for="profile">Scan profile</label>
       <select id="profile" name="profile">
        <option value="passive">Passive — read-only, headers and public files</option>
        <option value="standard">Standard — adds directory listing and common exposure checks</option>
        <option value="advanced">Advanced — same checks, intended for verified authorized environments</option>
       </select></div>
      <div class="field"><label class="check"><input type="checkbox" id="authorized"><span>I own this website, or I have explicit written authorization to run a security assessment against it (e.g. a scope you control on Bugcrowd/HackerOne, or your own written permission). I understand this platform performs non-destructive checks only.</span></label></div>
      <button class="btn primary block" type="submit" data-busy="Starting scan">Start scan</button>
     </form>
    </div>`;
  },
  mount: () => {
    const f = $('#f'); if (!f) return;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const box = $('.form-error', f), btn = $('button[type=submit]', f);
      box.hidden = true; $('#eurl').textContent = '';
      const url = $('#url', f).value.trim();
      if (!/^https?:\/\/.+/i.test(url)) { $('#eurl').textContent = 'Enter a full URL starting with http:// or https://.'; return; }
      if (!$('#authorized', f).checked) { box.textContent = 'You must confirm authorization before scanning.'; box.hidden = false; return; }
      btn.disabled = true; const label = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> Starting scan';
      const { data, error } = await callFn('security-scan', {
        url, profile: $('#profile', f).value, authorized: true, label: $('#label', f).value.trim() || null
      });
      if (error) { box.textContent = error; box.hidden = false; btn.disabled = false; btn.innerHTML = label; return; }
      go('scan-report', { id: data.scan_id, fresh: '1' }, true);
    });
  }
};


/* ---------- Attack Testing Center ---------- 
   This page orchestrates only the existing security-scan backend. It does
   not add exploit execution, credential attacks, destructive probes, or
   pretend that the selected profile runs checks the backend does not have. */
PAGES['attack-center'] = {
  title: 'Attack Testing Center',
  load: () => getCredits(),
  html: (credits) => `<div class="ph"><h1>Attack Testing Center</h1><p>Run a controlled, non-destructive security assessment against a website you own or are explicitly authorized to test. This center currently uses BLACKGLASS's existing scanner profiles; it does not execute exploit payloads or password attacks.</p></div>
   <div class="box" style="max-width:680px;margin-bottom:16px">
    <div class="row" style="margin-bottom:12px"><h3 style="margin:0">Assessment setup</h3><span class="badge ok">Safe checks only</span></div>
    <form id="attackForm">
     <div class="alert er form-error" role="alert" hidden></div>
     <div class="field"><label for="attackUrl">Authorized target URL</label><input id="attackUrl" type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://your-domain.example" required><div class="err" id="attackUrlErr"></div></div>
     <div class="field"><label for="attackLabel">Assessment label (optional)</label><input id="attackLabel" type="text" maxlength="120" placeholder="e.g. My staging website"></div>
     <div class="field"><label for="attackProfile">Assessment coverage</label>
      <select id="attackProfile">
       <option value="passive">Passive — read-only, headers and public files</option>
       <option value="standard">Standard — adds directory listing and common exposure checks</option>
       <option value="advanced">Advanced — same checks, intended for verified authorized environments</option>
      </select>
     </div>
     <div class="box" style="background:var(--s2);margin-bottom:14px">
      <h4 style="margin:0 0 8px">Safety limits</h4>
      <ul style="margin:0;padding-left:19px;color:var(--mu);font-size:13px;line-height:1.7">
       <li>Read-only or harmless, inert checks only.</li>
       <li>No credential guessing, brute-force, data modification, denial-of-service, or destructive commands.</li>
       <li>The existing backend enforces the actual checks for the selected profile.</li>
       <li>Only assess targets within your written authorization and scope.</li>
      </ul>
     </div>
     <div class="field"><label class="check"><input type="checkbox" id="attackAuthorized"><span>I own this target or have explicit written permission to assess it, and this target is within the agreed scope.</span></label></div>
     <button class="btn primary block" type="submit">Start authorized assessment</button>
    </form>
   </div>
   <div class="box">
    <h3 style="margin-bottom:8px">What happens after you start?</h3>
    <p class="mu" style="margin:0">BLACKGLASS submits the selected profile to its existing <code>security-scan</code> backend function, using the same profile definitions as the normal New Scan page. When it returns an assessment ID, you'll be taken to the normal scan report where you can review findings and export the available report formats.</p>
    <p class="hint" style="margin-top:10px">Individual test selection, pause/stop controls, and a separate attack-test history are not yet supported by the current backend. This page does not simulate those capabilities.</p>
   </div>`,
  mount: () => {
    const f = $('#attackForm');
    if (!f) return;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const box = $('.form-error', f), btn = $('button[type=submit]', f);
      box.hidden = true; $('#attackUrlErr').textContent = '';
      const url = $('#attackUrl').value.trim();
      if (!/^https?:\/\/.+/i.test(url)) {
        $('#attackUrlErr').textContent = 'Enter a full URL starting with http:// or https://.';
        return;
      }
      if (!$('#attackAuthorized').checked) {
        box.textContent = 'Confirm that you own the target or have written authorization.';
        box.hidden = false; return;
      }
      btn.disabled = true; const label = btn.innerHTML;
      btn.innerHTML = '<span class="spin"></span> Starting assessment';
      try {
        const { data, error } = await callFn('security-scan', {
          url, profile: $('#attackProfile').value, authorized: true,
          label: $('#attackLabel').value.trim() || 'Attack Testing Center assessment'
        });
        if (error) {
          box.textContent = error; box.hidden = false;
          btn.disabled = false; btn.innerHTML = label; return;
        }
        if (!data || !data.scan_id) {
          box.textContent = 'The scanner did not return an assessment ID. No report link was created.';
          box.hidden = false; btn.disabled = false; btn.innerHTML = label; return;
        }
        go('scan-report', { id: data.scan_id, fresh: '1' }, true);
      } catch (err) {
        box.textContent = err && err.message ? err.message : 'Could not start the assessment.';
        box.hidden = false; btn.disabled = false; btn.innerHTML = label;
      }
    });
  }
};

const DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

PAGES.schedules = {
  title: 'Schedules',
  load: async () => {
    const { data } = await sb.from('lab_schedules').select('*').order('created_at', { ascending: false });
    return { rows: data || [] };
  },
  html: ({ rows }) => `<div class="ph"><h1>Scheduled scans</h1><p>Run a scan automatically on a recurring schedule. Free during beta — a run that lands inside the scan cooldown is skipped and picked up at its next slot, not retried early.</p></div>
   <div class="box" style="max-width:640px;margin-bottom:20px">
    <h3>New schedule</h3>
    <form id="schedForm">
     <div class="alert er form-error" role="alert" hidden></div>
     <div class="field"><label for="sUrl">Target URL</label><input id="sUrl" type="text" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://example.com"><div class="err" id="sUrlErr"></div></div>
     <div class="field"><label for="sLabel">Label (optional)</label><input id="sLabel" type="text" maxlength="120" placeholder="e.g. Staging site"></div>
     <div class="field"><label for="sProfile">Scan profile</label>
      <select id="sProfile">
       <option value="passive">Passive — read-only, headers and public files</option>
       <option value="standard" selected>Standard — adds directory listing and common exposure checks</option>
       <option value="advanced">Advanced — same checks, intended for verified authorized environments</option>
      </select></div>
     <div class="field"><label for="sFreq">Frequency</label>
      <select id="sFreq">
       <option value="daily">Daily</option>
       <option value="weekly">Weekly</option>
      </select></div>
     <div class="field" id="sDowField" hidden><label for="sDow">Day of week</label>
      <select id="sDow">${DOW_NAMES.map((d, i) => `<option value="${i}">${d}</option>`).join('')}</select></div>
     <div class="field"><label for="sHour">Time (UTC)</label>
      <select id="sHour">${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === 3 ? 'selected' : ''}>${String(h).padStart(2, '0')}:00 UTC</option>`).join('')}</select></div>
     <div class="field"><label class="check"><input type="checkbox" id="sAuthorized"><span>I own this website, or I have explicit written authorization to run a recurring security assessment against it. I understand this platform performs non-destructive checks only.</span></label></div>
     <button class="btn primary block" type="submit" data-busy="Creating schedule">Create schedule</button>
    </form>
   </div>
   <div class="box">
    <h3 style="margin-bottom:12px">Your schedules</h3>
    ${rows.length ? `<table class="tbl"><thead><tr><th>Target</th><th>Profile</th><th>Frequency</th><th>Next run</th><th>Last result</th><th>Status</th><th></th></tr></thead><tbody>
     ${rows.map(r => `<tr>
       <td class="mono" style="word-break:break-all">${esc(r.url)}${r.label ? `<div class="mu" style="font-size:12px">${esc(r.label)}</div>` : ''}</td>
       <td>${esc(r.profile)}</td>
       <td>${r.frequency === 'weekly' ? `Weekly (${DOW_NAMES[r.day_of_week ?? 0]})` : 'Daily'} · ${String(r.hour_utc).padStart(2, '0')}:00 UTC</td>
       <td>${fdate(r.next_run_at)}</td>
       <td>${r.last_status ? esc(r.last_status) : '<span class="mu">—</span>'}</td>
       <td><span class="badge ${r.active ? 'completed' : 'unavailable'}">${r.active ? 'Active' : 'Paused'}</span></td>
       <td><div style="display:flex;gap:6px;flex-wrap:wrap">
         <button class="btn sm" data-toggle="${r.id}" data-active="${r.active}">${r.active ? 'Pause' : 'Resume'}</button>
         <button class="btn sm" data-del="${r.id}">Delete</button>
       </div></td>
     </tr>`).join('')}
    </tbody></table>` : '<p class="empty">No schedules yet — create one above.</p>'}
   </div>`,
  mount: () => {
    const freq = $('#sFreq'), dowField = $('#sDowField');
    const syncDow = () => { dowField.hidden = freq.value !== 'weekly'; };
    freq.addEventListener('change', syncDow); syncDow();

    const f = $('#schedForm');
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const box = $('.form-error', f), btn = $('button[type=submit]', f);
      box.hidden = true; $('#sUrlErr').textContent = '';
      const url = $('#sUrl').value.trim();
      if (!/^https?:\/\/.+/i.test(url)) { $('#sUrlErr').textContent = 'Enter a full URL starting with http:// or https://.'; return; }
      if (!$('#sAuthorized').checked) { box.textContent = 'You must confirm authorization before scheduling.'; box.hidden = false; return; }
      const frequency = freq.value;
      const dayOfWeek = frequency === 'weekly' ? Number($('#sDow').value) : null;
      const hourUtc = Number($('#sHour').value);
      btn.disabled = true; const label0 = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> Creating schedule';
      const { error } = await sb.from('lab_schedules').insert({
        url, label: $('#sLabel').value.trim() || null, profile: $('#sProfile').value,
        frequency, day_of_week: dayOfWeek, hour_utc: hourUtc, active: true,
        next_run_at: computeNextRun(frequency, dayOfWeek ?? 0, hourUtc),
      });
      btn.disabled = false; btn.innerHTML = label0;
      if (error) { box.textContent = error.message || 'Could not create the schedule.'; box.hidden = false; return; }
      toast('Schedule created.', 'ok');
      go('schedules', {}, true);
    });

    document.querySelectorAll('[data-toggle]').forEach(btn => btn.addEventListener('click', async () => {
      const active = btn.dataset.active === 'true';
      const { error } = await sb.from('lab_schedules').update({ active: !active }).eq('id', btn.dataset.toggle);
      if (error) toast(error.message || 'Could not update schedule.', 'er'); else go('schedules', {}, true);
    }));
    document.querySelectorAll('[data-del]').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Delete this schedule? This cannot be undone.')) return;
      const { error } = await sb.from('lab_schedules').delete().eq('id', btn.dataset.del);
      if (error) toast(error.message || 'Could not delete schedule.', 'er'); else { toast('Schedule deleted.', 'ok'); go('schedules', {}, true); }
    }));
  }
};

PAGES['scan-report'] = {
  title: 'Scan Report',
  load: async q => {
    const id = q.get('id');
    const [scan, findings, score, branding] = await Promise.all([
      sb.from('lab_scans').select('*, lab_targets(url,label)').eq('id', id).maybeSingle(),
      sb.from('lab_findings').select('*').eq('scan_id', id).order('severity'),
      sb.from('lab_scan_scores').select('score').eq('scan_id', id).maybeSingle(),
      getBranding(),
    ]);
    return { scan: scan.data, findings: findings.data || [], fresh: q.get('fresh') === '1', score: score.data ? score.data.score : null, branding };
  },
  html: ({ scan, findings, fresh, score, branding }) => {
    if (!scan) return `<div class="box"><h1>Scan not found</h1><p class="mu">This scan doesn't exist or isn't yours.</p></div>`;
    const sevOrder = { critical: 0, high: 1, medium: 2, low: 3, informational: 4 };
    const sorted = [...findings].sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);
    const target = scan.lab_targets || {};
    const grade = gradeLetter(score);
    return `${brandPrintHead(branding)}<div class="ph"><h1 style="word-break:break-all">${esc(target.label || target.url)}</h1>
     <p class="mono mu" style="word-break:break-all">${esc(target.url)}</p>
     <div class="export-bar">
      <button class="btn sm" id="expPrint">Print / Save PDF</button>
      <button class="btn sm" id="expWord">Download Word</button>
      <button class="btn sm" id="expCsv">Download CSV</button>
      <button class="btn sm" id="expJson">Download JSON</button>
     </div></div>
    <div class="grid" style="margin-bottom:20px">
     <div class="box c3 stat"><div class="k">Status</div><div class="v" style="font-size:20px"><span class="badge ${scan.status}">${esc(scan.status)}</span></div></div>
     <div class="box c3 stat"><div class="k">Profile</div><div class="v" style="font-size:20px">${esc(scan.profile)}</div></div>
     <div class="box c3 stat"><div class="k">${scan.credits_charged != null ? 'Est. value' : 'Duration'}</div><div class="v" style="font-size:20px">${scan.credits_charged != null ? scan.credits_charged + ' cr (free)' : (scan.seconds_used || '—') + 's'}</div></div>
     <div class="box c3 stat"><div class="k">Grade</div><div class="v" style="font-size:20px">${grade ? `${gradeChip(score)} <span class="mu" style="font-size:13px">${score}/100</span>` : '—'}</div></div>
    </div>
    ${fresh ? `<div class="box" style="margin-bottom:20px"><h3>Scan log</h3><div class="console" id="console"></div></div>` : ''}
    ${scan.status === 'failed' ? `<div class="alert er">${esc(scan.error || 'The scan could not be completed.')}</div>` : ''}
    ${attackSummary(sorted)}
    <h3 style="margin:24px 0 14px">Findings (${sorted.length})</h3>
    ${sorted.length ? `<ul class="flist">${sorted.map(f => findingCard(f)).join('')}</ul>` : '<p class="empty">No findings were produced by this scan.</p>'}`;
  },
  mount: ({ scan, findings, fresh, score, branding }) => {
    if (fresh && scan && Array.isArray(scan.checks_run) && scan.checks_run.length) playConsole(scan.checks_run);
    bindStatusSelects();
    if (!scan) return;
    const target = scan.lab_targets || {};
    const base = slug(target.label || target.url);
    $('#expPrint').onclick = () => window.print();
    $('#expJson').onclick = () => downloadBlob(`blackglass-scan-${base}.json`, JSON.stringify({
      generated_by: (branding && branding.brand_name) || 'BLACKGLASS',
      target: { url: target.url, label: target.label || null },
      scan: { id: scan.id, profile: scan.profile, status: scan.status, resolved_ip: scan.resolved_ip,
        credits_charged: scan.credits_charged, seconds_used: scan.seconds_used, started_at: scan.started_at, finished_at: scan.finished_at },
      findings: findings.map(f => {
        const at = attackTypeFor(f);
        return { ...f, attack_type: at.name, attack_type_explanation: at.blurb, detected_at: fdate(f.created_at) };
      }),
      exported_at: new Date().toISOString(),
    }, null, 2), 'application/json');
    $('#expWord').onclick = () => downloadBlob(`blackglass-scan-${base}.doc`, scanReportRtf({ branding, target, scan, findings, score }), 'application/msword');
    $('#expCsv').onclick = () => {
      const rows = findings.map(f => {
        const at = attackTypeFor(f);
        return { ...f, attack_type: at.name, detected_at: fdate(f.created_at) };
      });
      const headers = ['title', 'attack_type', 'category', 'severity', 'confidence', 'status', 'affected_endpoint', 'evidence', 'technical_explanation', 'potential_impact', 'remediation', 'owasp_reference', 'detected_at'];
      downloadBlob(`blackglass-scan-${base}.csv`, toCsv(rows, headers), 'text/csv');
    };
  }
};

function findingCard(f) {
  const at = attackTypeFor(f);
  return `<li class="fcard">
   <div class="fh"><span class="badge ${f.severity}">${esc(f.severity)}</span><span class="badge" style="background:var(--s2);color:var(--mu)">${esc(f.confidence)}</span>
    <strong>${esc(f.title)}</strong>
    <select class="statusSel" data-finding="${f.id}">
     ${['new','confirmed','false_positive','fixed'].map(s => `<option value="${s}" ${f.status === s ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}
    </select></div>
   <div class="atk" style="margin:8px 0;padding:10px 12px;border-radius:8px;background:var(--s2);border-left:3px solid var(--acc)">
    <div style="font-weight:600">This is ${/^[aeiou]/i.test(at.name) ? 'an' : 'a'} <span style="color:var(--acc)">${esc(at.name)}</span> finding <span class="mu" style="font-weight:400;font-size:12px">(${esc(at.tag)})</span></div>
    <p class="mu" style="margin:4px 0 0;font-size:13px">${esc(at.blurb)}</p>
   </div>
   ${f.affected_endpoint ? `<div class="ep">${esc(f.affected_endpoint)}</div>` : ''}
   <dl>
    <dt>Detected</dt><dd>${fdate(f.created_at)}</dd>
    <dt>Evidence</dt><dd>${esc(f.evidence)}</dd>
    ${f.owasp_reference ? `<dt>OWASP</dt><dd>${esc(f.owasp_reference)}</dd>` : ''}
   </dl>
   <details class="fdetail"><summary>Explanation, impact &amp; fix</summary>
    <dl style="margin-top:10px">
     ${f.technical_explanation ? `<dt>What this means</dt><dd>${esc(f.technical_explanation)}</dd>` : ''}
     ${f.potential_impact ? `<dt>Potential impact</dt><dd>${esc(f.potential_impact)}</dd>` : ''}
     ${f.verification_steps ? `<dt>Verify it yourself</dt><dd>${esc(f.verification_steps)}</dd>` : ''}
     ${f.remediation ? `<dt>How to fix it</dt><dd>${esc(f.remediation)}</dd>` : ''}
    </dl></details>
  </li>`;
}

function bindStatusSelects() {
  document.querySelectorAll('.statusSel').forEach(sel => sel.addEventListener('change', async () => {
    const { error } = await sb.from('lab_findings').update({ status: sel.value }).eq('id', sel.dataset.finding);
    if (error) toast('Could not update status.', 'er'); else toast('Status updated.', 'ok');
  }));
}

async function playConsole(lines) {
  const box = $('#console'); if (!box) return;
  for (const line of lines) {
    const m = line.match(/^(\S+)\s(.*)$/);
    const row = document.createElement('div'); row.className = 'ln';
    row.innerHTML = `<span class="t">${esc((m ? m[1] : '').split('T')[1]?.slice(0,8) || '')}</span> ${esc(m ? m[2] : line)}`;
    box.appendChild(row); box.scrollTop = box.scrollHeight;
    await sleep(90);
  }
  const cur = document.createElement('span'); cur.className = 'cursor'; box.appendChild(cur);
}

PAGES.history = {
  title: 'Scan History',
  load: async () => {
    const { data } = await sb.from('lab_scans').select('id,status,started_at,profile,credits_charged,lab_targets(url)').order('started_at', { ascending: false }).limit(100);
    const scores = await getScoresMap((data || []).map(s => s.id));
    return { data: data || [], scores };
  },
  html: ({ data, scores }) => `<div class="ph"><h1>Scan history</h1><p>Every assessment you've run.</p></div>
   <div class="box">${data && data.length ? `<table class="tbl"><thead><tr><th>Target</th><th>Profile</th><th>Status</th><th>Grade</th><th>Est. value</th><th>Date</th></tr></thead><tbody>
    ${data.map(s => `<tr class="clk" data-link data-go="scan-report&id=${s.id}"><td class="mono" style="word-break:break-all">${esc((s.lab_targets||{}).url || '—')}</td><td>${esc(s.profile)}</td><td><span class="badge ${s.status}">${esc(s.status)}</span></td><td>${gradeChip(scores[s.id]) || '—'}</td><td>${s.credits_charged != null ? s.credits_charged : '—'}</td><td>${fdate(s.started_at)}</td></tr>`).join('')}
   </tbody></table>` : '<p class="empty">No scans yet.</p>'}</div>`,
  mount: () => bindRowLinks()
};

PAGES.findings = {
  title: 'All Findings',
  load: () => sb.from('lab_findings').select('*').order('created_at', { ascending: false }).limit(200),
  html: ({ data }) => `<div class="ph"><h1>All findings</h1><p>Across every scan you've run, most recent first.</p></div>
   ${data && data.length ? `<ul class="flist">${data.map(findingCard).join('')}</ul>` : '<p class="empty">No findings yet.</p>'}`,
  mount: () => bindStatusSelects()
};

/* ---------- OSINT reconnaissance ---------- */

PAGES.osint = {
  title: 'OSINT Recon',
  load: () => sb.from('lab_osint_lookups').select('id,domain,status,created_at').order('created_at', { ascending: false }).limit(25),
  html: ({ data }) => `<div class="ph"><h1>OSINT reconnaissance</h1><p>Passive, public-record lookups — DNS, WHOIS/RDAP, certificate transparency, derived subdomains, and security.txt. Free and unlimited; nothing here touches your scan credits.</p></div>
   <div class="box" style="max-width:600px;margin-bottom:24px">
    <form id="of">
     <div class="alert er form-error" role="alert" hidden></div>
     <div class="field"><label for="domain">Domain</label><input id="domain" name="domain" type="text" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="example.com"><div class="err" id="edomain"></div></div>
     <div class="field"><label class="check"><input type="checkbox" id="oauth"><span>I own this domain, or I am conducting authorized reconnaissance against it.</span></label></div>
     <button class="btn primary block" type="submit" data-busy="Running">Run reconnaissance</button>
    </form>
   </div>
   <h3 style="margin-bottom:12px">Recent lookups</h3>
   <div class="box">${data && data.length ? `<table class="tbl"><thead><tr><th>Domain</th><th>Status</th><th>Date</th></tr></thead><tbody>
    ${data.map(r => `<tr class="clk" data-link data-go="osint-report&id=${r.id}"><td class="mono">${esc(r.domain)}</td><td><span class="badge ${r.status}">${esc(r.status)}</span></td><td>${fdate(r.created_at)}</td></tr>`).join('')}
   </tbody></table>` : '<p class="empty">No lookups yet. Run your first one above.</p>'}</div>`,
  mount: () => {
    bindRowLinks();
    const f = $('#of'); if (!f) return;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const box = $('.form-error', f), btn = $('button[type=submit]', f);
      box.hidden = true; $('#edomain').textContent = '';
      const domain = $('#domain', f).value.trim();
      if (!domain) { $('#edomain').textContent = 'Enter a domain, e.g. example.com.'; return; }
      if (!$('#oauth', f).checked) { box.textContent = 'You must confirm authorization before running reconnaissance.'; box.hidden = false; return; }
      btn.disabled = true; const label = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> Running';
      const { data, error } = await callFn('osint-lookup', { domain, authorized: true });
      if (error) { box.textContent = error; box.hidden = false; btn.disabled = false; btn.innerHTML = label; return; }
      go('osint-report', { id: data.lookup_id, fresh: '1' }, true);
    });
  }
};

function sectionBadge(section) {
  if (!section) return '<span class="badge unavailable">unavailable</span>';
  return section.status === 'ok' ? '<span class="badge ok">available</span>' : `<span class="badge unavailable">unavailable</span>`;
}

function dnsBlock(dns) {
  if (!dns || !dns.data) return '<p class="hint">No DNS data.</p>';
  const order = ['A', 'AAAA', 'MX', 'NS', 'TXT', 'CAA', 'SOA'];
  const rows = order.filter(t => dns.data[t] && dns.data[t].length);
  if (!rows.length) return '<p class="hint">No records found.</p>';
  return `<dl class="kv">${rows.map(t => `<dt>${t}</dt><dd><ul class="reclist">${dns.data[t].map(v => `<li>${esc(v)}</li>`).join('')}</ul></dd>`).join('')}</dl>`;
}

function rdapBlock(rdap) {
  if (!rdap || rdap.status !== 'ok' || !rdap.data) return `<p class="hint">${esc((rdap && rdap.reason) || 'Not available.')}</p>`;
  const d = rdap.data;
  return `<dl class="kv">
   <dt>Registrar</dt><dd>${esc(d.registrar || '—')}</dd>
   <dt>Registered</dt><dd>${fdate(d.registered)}</dd>
   <dt>Last changed</dt><dd>${fdate(d.last_changed)}</dd>
   <dt>Expires</dt><dd>${fdate(d.expires)}</dd>
   <dt>Status</dt><dd>${(d.status || []).map(esc).join(', ') || '—'}</dd>
   <dt>Nameservers</dt><dd>${(d.nameservers || []).map(esc).join(', ') || '—'}</dd>
  </dl>`;
}

function certsBlock(certs) {
  if (!certs || certs.status !== 'ok' || !certs.data) return `<p class="hint">${esc((certs && certs.reason) || 'Not available.')}</p>`;
  return `<p>${certs.data.count} certificate record${certs.data.count === 1 ? '' : 's'} found in public certificate-transparency logs.</p>`;
}

function subdomainsBlock(sub) {
  if (!sub || sub.status !== 'ok' || !sub.data || !sub.data.length) return `<p class="hint">${esc((sub && sub.reason) || 'No subdomains found.')}</p>`;
  return `<table class="tbl"><thead><tr><th>Name</th><th>Status</th></tr></thead><tbody>
   ${sub.data.map(s => `<tr><td class="mono" style="word-break:break-all">${esc(s.name)}</td><td>${s.resolved === true ? '<span class="badge resolved">resolves</span>' : s.resolved === false ? '<span class="badge unavailable">not confirmed</span>' : '<span class="hint">not probed</span>'}</td></tr>`).join('')}
  </tbody></table>`;
}

function securityContactBlock(sc) {
  if (!sc || sc.status !== 'ok' || !sc.data) return `<p class="hint">${esc((sc && sc.reason) || 'No security.txt found.')}</p>`;
  return `<p class="hint" style="margin-bottom:8px">Found at <span class="mono">${esc(sc.data.url)}</span></p>
   ${sc.data.contacts.length ? `<ul class="reclist">${sc.data.contacts.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : '<p class="hint">No Contact: lines found.</p>'}`;
}

PAGES['osint-report'] = {
  title: 'OSINT Report',
  load: async q => {
    const id = q.get('id');
    const [{ data }, branding] = await Promise.all([
      sb.from('lab_osint_lookups').select('*').eq('id', id).maybeSingle(),
      getBranding(),
    ]);
    return { lookup: data, fresh: q.get('fresh') === '1', branding };
  },
  html: ({ lookup, fresh, branding }) => {
    if (!lookup) return `<div class="box"><h1>Lookup not found</h1><p class="mu">This lookup doesn't exist or isn't yours.</p></div>`;
    return `${brandPrintHead(branding)}<div class="ph"><h1 class="mono" style="word-break:break-all">${esc(lookup.domain)}</h1>
     <p class="mu">${fdate(lookup.created_at)} · <span class="badge ${lookup.status}">${esc(lookup.status)}</span></p>
     <div class="export-bar">
      <button class="btn sm" id="expPrint">Print / Save PDF</button>
      <button class="btn sm" id="expJson">Download JSON</button>
      <button class="btn sm" id="expCsv">Download Subdomains CSV</button>
     </div></div>
    ${fresh && lookup.status === 'running' ? `<div class="box" style="margin-bottom:20px"><h3>Running…</h3><p class="hint">Refresh in a few seconds if this doesn't update.</p></div>` : ''}
    ${lookup.status === 'failed' ? `<div class="alert er">${esc(lookup.error || 'The lookup could not be completed.')}</div>` : ''}
    ${fresh && Array.isArray(lookup.checks_run) && lookup.checks_run.length ? `<div class="box" style="margin-bottom:20px"><h3>Lookup log</h3><div class="console" id="console"></div></div>` : ''}
    <div class="grid">
     <div class="box c6"><div class="section-head"><h3>DNS records</h3>${sectionBadge(lookup.dns)}</div>${dnsBlock(lookup.dns)}</div>
     <div class="box c6"><div class="section-head"><h3>WHOIS / RDAP</h3>${sectionBadge(lookup.rdap)}</div>${rdapBlock(lookup.rdap)}</div>
     <div class="box c6"><div class="section-head"><h3>Certificate transparency</h3>${sectionBadge(lookup.certs)}</div>${certsBlock(lookup.certs)}</div>
     <div class="box c6"><div class="section-head"><h3>Security contact</h3>${sectionBadge(lookup.security_contact)}</div>${securityContactBlock(lookup.security_contact)}</div>
     <div class="box c12"><div class="section-head"><h3>Subdomains (from certificate logs)</h3>${sectionBadge(lookup.subdomains)}</div>${subdomainsBlock(lookup.subdomains)}</div>
    </div>`;
  },
  mount: ({ lookup, fresh, branding }) => {
    if (fresh && lookup && Array.isArray(lookup.checks_run) && lookup.checks_run.length) playConsole(lookup.checks_run);
    if (!lookup) return;
    const base = slug(lookup.domain);
    $('#expPrint').onclick = () => window.print();
    $('#expJson').onclick = () => downloadBlob(`blackglass-osint-${base}.json`, JSON.stringify({
      generated_by: (branding && branding.brand_name) || 'BLACKGLASS',
      domain: lookup.domain, status: lookup.status, created_at: lookup.created_at, finished_at: lookup.finished_at,
      dns: lookup.dns, rdap: lookup.rdap, certs: lookup.certs, subdomains: lookup.subdomains, security_contact: lookup.security_contact,
      exported_at: new Date().toISOString(),
    }, null, 2), 'application/json');
    $('#expCsv').onclick = () => {
      const rows = (lookup.subdomains && lookup.subdomains.data) || [];
      downloadBlob(`blackglass-osint-${base}-subdomains.csv`, toCsv(rows, ['name', 'resolved']), 'text/csv');
    };
  }
};

/* ---------- Learning Lab ----------
   Every exercise here runs entirely client-side against a fake, in-memory
   "mock server" — no real network request ever leaves the browser, and
   nothing here touches your scan credits, targets, or any real site.
   Each one is clearly labeled as a simulation. */

const LEARN_TOPICS = [
  { id: 'sqli', title: 'SQL Injection', level: 'Beginner', blurb: 'Step-by-step: bypass a simulated login by breaking out of a SQL query.' },
  { id: 'xss', title: 'Cross-Site Scripting', level: 'Beginner', blurb: 'Step-by-step: find input that a mock comment box reflects back unescaped.' },
  { id: 'bruteforce', title: 'Brute Force Attacks', level: 'Beginner', blurb: 'Step-by-step: see why unlimited login attempts break an account, and what stops it.' },
  { id: 'breach-check', title: 'Password Breach Check', level: 'Beginner', blurb: 'Check whether one of your own passwords has appeared in a known data breach — a real, privacy-safe lookup, not a simulation.', real: true },
  { id: 'access', title: 'Access Control (IDOR)', level: 'Beginner', blurb: 'See how changing an ID in a URL can expose someone else’s data.' },
  { id: 'auth', title: 'Authentication Weaknesses', level: 'Intermediate', blurb: 'Explore password strength and brute-force protection.' },
  { id: 'headers', title: 'Security Headers', level: 'Intermediate', blurb: 'Build a response header set and see what’s missing.' },
  { id: 'validation', title: 'Input Validation', level: 'Intermediate', blurb: 'Try to slip bad input past a sloppy validator.' },
  { id: 'tls', title: 'HTTPS / TLS', level: 'Intermediate', blurb: 'Diagnose issues in a few sample connection reports.' },
];

// Shown on the Learning Lab index and every module: the legal boundary that
// makes any of this okay to practice for real, not just in this sandbox.
// Referenced explicitly since this is what people ask about first — these
// exercises are safe because they're simulated, but testing a *real* site
// for any of this is only legal with clear authorization.
const LEGAL_NOTE = `<div class="alert ok" style="margin-bottom:20px">
  <b>Legal in this sandbox, and legal on a real site — but only with permission.</b>
  Everything below runs against a mock target built into this page; nothing leaves your browser.
  To practice these same techniques against a real website or app, you need explicit authorization —
  either you own the target, or it's listed as in-scope on a bug bounty / responsible-disclosure
  program such as <b>Bugcrowd</b> or <b>HackerOne</b>, where the owner has agreed in writing to be
  tested under the program's rules of engagement. Testing a site you don't own and have no
  permission to test is illegal in most countries, even if your intent is good — "I was just
  checking" is not a legal defense. BLACKGLASS's own live scanner enforces this with an
  authorization checkbox on every scan; this Learning Lab exists so you can build the skill
  safely before you ever point it at something real.
 </div>`;

function renderSteps(steps) {
  if (!steps || !steps.length) return '';
  return `<ol class="steps" style="margin:0 0 22px;padding-left:22px">
   ${steps.map(s => `<li style="margin-bottom:14px"><strong>${esc(s.title)}</strong><p class="mu" style="margin:4px 0 0">${esc(s.text)}</p></li>`).join('')}
  </ol>`;
}

PAGES.learn = {
  title: 'Learning Lab',
  html: () => `<div class="ph"><h1>Learning Lab</h1><p>Short, hands-on exercises that simulate common vulnerability classes in an isolated sandbox — nothing here runs against a real site.</p></div>
   ${LEGAL_NOTE}
   <div class="grid">
    ${LEARN_TOPICS.map(t => `<a class="box c6 learn-card" href="?p=learn-module&topic=${t.id}" data-link>
      <div class="lvl">${esc(t.level)}</div><h3 style="margin:4px 0 6px">${esc(t.title)}</h3><p class="mu" style="margin:0">${esc(t.blurb)}</p>
     </a>`).join('')}
   </div>`,
  mount: () => bindRowLinks()
};

const LEARN = {};

LEARN.sqli = {
  steps: [
    { title: '1. What SQL Injection actually is', text: 'A database query gets built by gluing your raw input into a string of SQL code. If the app never checks what you typed, anything you enter becomes part of the command the database runs — not just a value inside it.' },
    { title: '2. Where it shows up', text: 'Login forms, search boxes, URL parameters (?id=5) — anywhere user input reaches a database query. The mock login below builds exactly this kind of query live as you type, so you can watch it happen.' },
    { title: '3. Try the bypass yourself', text: 'In the sandbox below, type a password that changes the query\'s logic instead of trying to guess the real one — for example, something that makes the WHERE clause always true, or comments out the rest of the query.' },
    { title: '4. Why it works', text: 'The query becomes SELECT * FROM users WHERE username=\'admin\' AND password=\'\' OR \'1\'=\'1\'. Because \'1\'=\'1\' is always true, the whole condition is true regardless of the real password — the database happily returns the admin row.' },
    { title: '5. Doing this legally on a real target', text: 'On your own site, or a target explicitly in-scope on Bugcrowd/HackerOne, you\'d run the same idea with a tool like BLACKGLASS\'s scanner (it probes query parameters for database-error signatures) or manual testing — always under the program\'s written rules, never against a site you don\'t have permission to test.' },
    { title: '6. The fix', text: 'Parameterized queries / prepared statements. The database driver sends your input as a separate data value, never as part of the SQL text, so it can never change the query\'s logic — no matter what you type.' },
  ],
  html: () => `<div class="box" style="max-width:560px">
    <p class="hint" style="margin-bottom:14px">This mock login builds a query like <span class="mono">SELECT * FROM users WHERE username='..' AND password='..'</span> and never escapes your input. Try to log in <em>without</em> knowing a real password.</p>
    <div class="field"><label>Username</label><input id="lu" type="text" value="admin"></div>
    <div class="field"><label>Password</label><input id="lp" type="text" placeholder="try something"></div>
    <button class="btn primary" id="lgo">Log in</button>
    <div class="mock-box" id="lquery"></div>
    <div id="lresult"></div>
   </div>`,
  mount: () => {
    const show = () => { $('#lquery').textContent = `SELECT * FROM users WHERE username='${$('#lu').value}' AND password='${$('#lp').value}'`; };
    show();
    $('#lu').oninput = show; $('#lp').oninput = show;
    $('#lgo').onclick = () => {
      const u = $('#lu').value, p = $('#lp').value;
      const combined = (u + ' ' + p).toLowerCase();
      const bypass = /'\s*or\s*'?1'?\s*=\s*'?1|'\s*or\s*true|'\s*--|'\s*#/.test(combined);
      $('#lresult').innerHTML = bypass
        ? `<div class="sim-result vuln"><b>Logged in as admin — without the password.</b><br>Your input changed the query's logic so the password check was always true (or was commented out). This is classic SQL injection.<br><br><b>Fix:</b> use parameterized queries (prepared statements) so user input is always treated as data, never as part of the SQL itself.</div>`
        : `<div class="sim-result safe">No bypass. Hint: what if your input could make the password check always evaluate to true, or comment out the rest of the query? Try a value containing <span class="mono">' OR '1'='1</span>.</div>`;
    };
  }
};

LEARN.xss = {
  steps: [
    { title: '1. What Cross-Site Scripting actually is', text: 'A page takes text you submit (a comment, a search term, a URL parameter) and puts it back into the page\'s HTML without neutralizing it first. If that text contains a <script> tag or an event handler, the browser runs it like any other code on the page.' },
    { title: '2. Who it actually attacks', text: 'Not the server — the next person who views the page. A reflected or stored script runs in their browser, with their session, their cookies, their logged-in access. That\'s what makes it dangerous even though no "hacking" of the server happened.' },
    { title: '3. Try it in the sandbox below', text: 'Post a comment containing a tag the page wouldn\'t expect, like an image with a broken source and an onerror handler. If it would run unescaped, the sandbox tells you.' },
    { title: '4. Why it works', text: 'A vulnerable site inserts your comment directly into the page\'s HTML. Your <img src=x onerror=...> becomes real markup, the browser tries to load a broken image, fails, and runs the onerror script — all inside that visitor\'s session.' },
    { title: '5. Doing this legally on a real target', text: 'BLACKGLASS\'s own scanner runs a safe version of this: it submits a harmless, inert marker string into a target\'s query parameters and checks whether it comes back unescaped — never an executing payload — and only against a target you\'ve confirmed you\'re authorized to test, such as your own site or one in-scope on Bugcrowd/HackerOne.' },
    { title: '6. The fix', text: 'HTML-encode anything user-supplied before it\'s rendered into a page (so < becomes &lt;, etc.), and add a Content-Security-Policy header as a second layer of defense in case encoding is ever missed somewhere.' },
  ],
  html: () => `<div class="box" style="max-width:560px">
    <p class="hint" style="margin-bottom:14px">This mock comment box reflects your text back onto the "page" without encoding it. Find input that would run as HTML/script in a real unescaped reflection (detected here by pattern, not actually executed).</p>
    <div class="field"><label>Leave a comment</label><textarea id="xc" rows="3" style="width:100%;background:var(--bg);border:1px solid var(--line);border-radius:8px;color:var(--tx);padding:9px 12px;font:inherit"></textarea></div>
    <button class="btn primary" id="xgo">Post comment</button>
    <div id="xresult"></div>
   </div>`,
  mount: () => {
    $('#xgo').onclick = () => {
      const v = $('#xc').value;
      const hit = /<script|onerror\s*=|onload\s*=|<img|<svg|javascript:/i.test(v);
      const escaped = esc(v);
      $('#xresult').innerHTML = `<div class="mock-box">Comment wall (escaped, as a safe site would render it):\n${escaped || '(empty)'}</div>` +
        (hit
          ? `<div class="sim-result vuln"><b>That payload would execute on a vulnerable site.</b><br>A real site that reflects this without HTML-encoding would run your tag/script in every visitor's browser. <br><br><b>Fix:</b> HTML-encode all user input before rendering it, and add a Content-Security-Policy as defense in depth.</div>`
          : `<div class="sim-result safe">Reflected safely — no tag or script handler detected. Try something like <span class="mono">&lt;img src=x onerror=alert(1)&gt;</span>.</div>`);
    };
  }
};

LEARN.access = {
  html: () => `<div class="box" style="max-width:560px">
    <p class="hint" style="margin-bottom:10px">You're signed in as <b>customer #1001</b>. This mock "View my order" page takes an order ID straight from the URL.</p>
    <div class="toggle-row"><button class="active" data-m="vuln">Vulnerable version</button><button data-m="fixed">Fixed version</button></div>
    <div class="field"><label>Order ID to view</label><input id="oid" type="text" value="5001"></div>
    <button class="btn primary" id="ogo">View order</button>
    <div id="oresult"></div>
   </div>`,
  mount: () => {
    const ORDERS = { '5001': { owner: 1001, item: 'USB cable', total: '$6.50' }, '5002': { owner: 1002, item: 'Laptop stand', total: '$42.00' }, '5003': { owner: 1003, item: 'Webcam', total: '$29.99' } };
    let mode = 'vuln';
    document.querySelectorAll('.toggle-row button').forEach(b => b.onclick = () => {
      document.querySelectorAll('.toggle-row button').forEach(x => x.classList.remove('active')); b.classList.add('active'); mode = b.dataset.m;
    });
    $('#ogo').onclick = () => {
      const id = $('#oid').value.trim();
      const order = ORDERS[id];
      if (!order) { $('#oresult').innerHTML = `<div class="sim-result safe">No such order.</div>`; return; }
      const mine = order.owner === 1001;
      if (mode === 'vuln' || mine) {
        $('#oresult').innerHTML = `<div class="mock-box">Order #${esc(id)}: ${esc(order.item)} — ${esc(order.total)} (belongs to customer #${order.owner})</div>` +
          (!mine ? `<div class="sim-result vuln"><b>You just viewed someone else's order.</b><br>The endpoint trusted the ID in the URL and never checked it belonged to the logged-in user — an Insecure Direct Object Reference (IDOR).<br><br><b>Fix:</b> always check that the requested resource's owner matches the authenticated user, server-side.</div>`
                     : `<div class="sim-result safe">That's your own order — no issue here.</div>`);
      } else {
        $('#oresult').innerHTML = `<div class="sim-result safe">403 Forbidden — the fixed version checks that order #${esc(id)} belongs to customer #1001 before returning it.</div>`;
      }
    };
  }
};

LEARN.auth = {
  html: () => `<div class="box" style="max-width:560px">
    <p class="hint" style="margin-bottom:10px">Type a password to see a rough crack-time estimate, then try the brute-force simulation below.</p>
    <div class="field"><label>Password</label><input id="pw" type="text"></div>
    <div id="pwresult"></div>
    <hr style="border-color:var(--line);margin:20px 0">
    <div class="toggle-row"><button class="active" data-m="off">No rate limiting</button><button data-m="on">Rate limited (5 tries)</button></div>
    <button class="btn primary" id="bgo">Simulate 20 login attempts against "P@ssw0rd"</button>
    <div id="bresult"></div>
   </div>`,
  mount: () => {
    const show = () => {
      const v = $('#pw').value;
      let pool = 0;
      if (/[a-z]/.test(v)) pool += 26; if (/[A-Z]/.test(v)) pool += 26; if (/\d/.test(v)) pool += 10; if (/[^a-zA-Z0-9]/.test(v)) pool += 32;
      const entropy = v.length * Math.log2(pool || 1);
      const guesses = Math.pow(2, entropy) / 2;
      const seconds = guesses / 1e10; // ~10B guesses/sec, a realistic offline GPU cracking rate
      let human = seconds < 1 ? 'instantly' : seconds < 60 ? `${seconds.toFixed(1)}s` : seconds < 3600 ? `${(seconds / 60).toFixed(1)} min` : seconds < 86400 * 365 ? `${(seconds / 86400).toFixed(1)} days` : `${(seconds / (86400 * 365)).toExponential(1)} years`;
      $('#pwresult').innerHTML = v ? `<p class="hint">Estimated offline crack time (rough, GPU-class attacker): <b>${human}</b></p>` : '';
    };
    $('#pw').oninput = show;
    let limited = false;
    document.querySelectorAll('.toggle-row button').forEach(b => b.onclick = () => {
      document.querySelectorAll('.toggle-row button').forEach(x => x.classList.remove('active')); b.classList.add('active'); limited = b.dataset.m === 'on';
    });
    $('#bgo').onclick = () => {
      let tried = 0, locked = false, found = false;
      const log = [];
      for (let i = 1; i <= 20; i++) {
        if (limited && tried >= 5) { locked = true; log.push(`Attempt ${i}: blocked — account locked after 5 failed attempts`); continue; }
        tried++;
        const guess = i === 17 ? 'P@ssw0rd' : `guess${i}`;
        if (guess === 'P@ssw0rd') { found = true; log.push(`Attempt ${i}: "${guess}" — correct!`); if (!limited) break; }
        else log.push(`Attempt ${i}: "${guess}" — rejected`);
      }
      $('#bresult').innerHTML = `<div class="mock-box">${log.join('\n')}</div>` +
        (found
          ? `<div class="sim-result vuln"><b>Password found by brute force.</b><br>With no rate limiting, an attacker can try unlimited passwords automatically.<br><br><b>Fix:</b> lock or throttle accounts after a handful of failed attempts, and require multi-factor authentication.</div>`
          : `<div class="sim-result safe">Rate limiting stopped the attack before the correct password was reached.</div>`);
    };
  }
};

LEARN.bruteforce = {
  steps: [
    { title: '1. What a brute-force attack actually is', text: 'An attacker submits a huge number of password guesses against a login form, automatically, until one works — or until they run through a list of common/leaked passwords (a "credential stuffing" attack is the same idea, using real leaked username/password pairs instead of guesses).' },
    { title: '2. Why it works at all', text: 'A plain login form just checks each attempt and returns success/failure — it has no memory of how many times you\'ve already tried. Nothing stops a script from sending thousands of attempts a minute.' },
    { title: '3. Try it in the sandbox below', text: 'Simulate 20 automated login attempts against a known password, first with no protection, then with rate limiting switched on, and compare what happens.' },
    { title: '4. What actually stops it', text: 'Account lockout or exponential delay after a handful of failed attempts, CAPTCHA once attempts look automated, and — most effectively — multi-factor authentication, which makes a correct password alone useless to the attacker.' },
    { title: '5. Why BLACKGLASS\'s live scanner doesn\'t do this for real', text: 'Unlike the SQLi/XSS checks, a genuine brute-force test means actually hammering a real login form with repeated attempts — that\'s indistinguishable from the attack itself, can lock out real users, and can violate a target\'s terms of service even under a bug bounty unless the program explicitly authorizes credential-attack testing. This module stays a simulation for that reason; a real assessment of this risk is normally done by reviewing the login endpoint\'s rate-limiting configuration directly with the site owner, not by actually attacking it.' },
    { title: '6. Doing a real assessment legally', text: 'If you\'re authorized (your own site, or explicit scope on Bugcrowd/HackerOne that covers authentication testing), test with a small, bounded number of attempts and stop as soon as you\'ve confirmed whether lockout/rate-limiting triggers — there\'s no need to actually succeed in guessing a real password to prove the control is missing.' },
    { title: '7. The attacker\'s real wordlist', text: 'In practice, attackers rarely guess randomly — they run real passwords leaked in past breaches (a "credential stuffing" attack), because people reuse passwords across sites. That\'s what makes the next module, Password Breach Check, directly useful: it tells you if one of your own passwords is already sitting in that wordlist.' },
  ],
  html: () => `<div class="box" style="max-width:560px">
    <p class="hint" style="margin-bottom:10px">A mock account with a known password. Compare what happens with and without rate limiting.</p>
    <div class="toggle-row"><button class="active" data-m="off">No rate limiting</button><button data-m="on">Rate limited (5 tries)</button></div>
    <button class="btn primary" id="bf-go">Simulate 20 login attempts against "P@ssw0rd"</button>
    <div id="bf-result"></div>
   </div>`,
  mount: () => {
    let limited = false;
    document.querySelectorAll('.toggle-row button').forEach(b => b.onclick = () => {
      document.querySelectorAll('.toggle-row button').forEach(x => x.classList.remove('active')); b.classList.add('active'); limited = b.dataset.m === 'on';
    });
    $('#bf-go').onclick = () => {
      let tried = 0, found = false;
      const log = [];
      for (let i = 1; i <= 20; i++) {
        if (limited && tried >= 5) { log.push(`Attempt ${i}: blocked — account locked after 5 failed attempts`); continue; }
        tried++;
        const guess = i === 17 ? 'P@ssw0rd' : `guess${i}`;
        if (guess === 'P@ssw0rd') { found = true; log.push(`Attempt ${i}: "${guess}" — correct!`); if (!limited) break; }
        else log.push(`Attempt ${i}: "${guess}" — rejected`);
      }
      $('#bf-result').innerHTML = `<div class="mock-box">${log.join('\n')}</div>` +
        (found
          ? `<div class="sim-result vuln"><b>Password found by brute force.</b><br>With no rate limiting, an automated script can try unlimited passwords in seconds.<br><br><b>Fix:</b> lock or throttle the account after a handful of failed attempts, and require multi-factor authentication.</div>`
          : `<div class="sim-result safe">Rate limiting stopped the attack before the correct password was reached — this is what you want to see on a real target.</div>`);
    };
  }
};

/* This one module is not a simulation: it makes a real, privacy-safe network
   request to the Have I Been Pwned "Pwned Passwords" range API. k-anonymity
   means only a 5-character SHA-1 prefix ever leaves the browser — never the
   password, and never the full hash — so this is safe to offer for real. */
LEARN['breach-check'] = {
  steps: [
    { title: '1. Why "strong-looking" isn\'t the same as "safe"', text: 'A password can score well on length and character variety and still be worthless — if it was ever exposed in a real data breach, it\'s already sitting in the wordlists attackers try first, before any blind guessing even starts. That\'s what makes credential stuffing (previous module) so effective: attackers aren\'t guessing, they\'re replaying real leaked passwords.' },
    { title: '2. How this checks a password without ever sending it anywhere', text: 'This uses the Have I Been Pwned Pwned Passwords API with k-anonymity: the password is hashed with SHA-1 entirely inside your browser, and only the first 5 characters of that hash are sent over the network — never the password, never the full hash. The service returns every breached hash suffix that shares those 5 characters (typically several hundred), and the match is found locally, in your browser. Nobody — not BLACKGLASS, not Have I Been Pwned — ever sees the actual password.' },
    { title: '3. Check a password', text: 'Try it with a password you actually use (or an old, retired one) to see a real result below.' },
    { title: '4. What to do with the result', text: 'Any match at all — even a single occurrence — means change that password everywhere it\'s reused, right away. "Not found" is a good sign but not a guarantee of strength: it only means it isn\'t in this particular breach corpus yet. Pair this habit with a password manager generating a long, random, unique password per site, and multi-factor authentication wherever it\'s offered.' },
  ],
  html: () => `<div class="box" style="max-width:560px">
    <div class="alert in" style="margin-bottom:16px"><b>Only check a password that's yours.</b> This looks up a hash prefix against a public breach database for your own benefit — it's not a tool for looking up anyone else's credentials.</div>
    <div class="field"><label for="bc-pw">Password to check</label>
     <div style="display:flex;gap:8px">
      <input id="bc-pw" type="password" autocomplete="off" style="flex:1">
      <button type="button" class="btn sm" id="bc-toggle">Show</button>
     </div>
    </div>
    <button class="btn primary" id="bc-go" style="margin-top:10px">Check this password</button>
    <div id="bc-result" style="margin-top:14px"></div>
   </div>`,
  mount: () => {
    let shown = false;
    $('#bc-toggle').onclick = () => {
      shown = !shown;
      $('#bc-pw').type = shown ? 'text' : 'password';
      $('#bc-toggle').textContent = shown ? 'Hide' : 'Show';
    };
    async function sha1Hex(str) {
      const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(str));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    }
    $('#bc-go').onclick = async () => {
      const pw = $('#bc-pw').value;
      const out = $('#bc-result');
      if (!pw) { out.innerHTML = `<p class="hint">Enter a password first.</p>`; return; }
      out.innerHTML = `<p class="hint"><span class="spin"></span> Checking against the Have I Been Pwned breach corpus&hellip;</p>`;
      try {
        const hash = await sha1Hex(pw);
        const prefix = hash.slice(0, 5), suffix = hash.slice(5);
        const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, { headers: { 'Add-Padding': 'true' } });
        if (!res.ok) throw new Error(`service returned ${res.status}`);
        const text = await res.text();
        let count = 0;
        for (const line of text.split('\n')) {
          const parts = line.trim().split(':');
          if (parts[0] === suffix) { count = parseInt(parts[1], 10) || 0; break; }
        }
        out.innerHTML = count > 0
          ? `<div class="sim-result vuln"><b>Found in ${count.toLocaleString()} known breach${count === 1 ? '' : 'es'}.</b><br>Change this password everywhere you've used it — attackers already have it in their wordlists.</div>`
          : `<div class="sim-result safe"><b>Not found in this breach corpus.</b><br>Good sign — but still use a password manager to generate a long, unique password per site, and turn on multi-factor authentication where it's offered.</div>`;
      } catch (e) {
        out.innerHTML = `<div class="alert er">Couldn't reach the breach-check service right now (${esc(e.message || 'network error')}). Nothing about your password was sent anywhere — only a hash prefix is ever transmitted, and that step itself failed before anything else happened.</div>`;
      }
    };
  }
};

LEARN.headers = {
  html: () => {
    const opts = [
      ['hsts', 'Strict-Transport-Security'], ['csp', 'Content-Security-Policy'], ['xcto', 'X-Content-Type-Options'],
      ['xfo', 'X-Frame-Options'], ['rp', 'Referrer-Policy'],
    ];
    return `<div class="box" style="max-width:560px">
     <p class="hint" style="margin-bottom:10px">Check the headers you think a hardened site response should include, then score it.</p>
     ${opts.map(([id, name]) => `<label class="check" style="display:block;margin-bottom:8px"><input type="checkbox" id="h_${id}"><span class="mono">${name}</span></label>`).join('')}
     <button class="btn primary" id="hgo" style="margin-top:10px">Score my response</button>
     <div id="hresult"></div>
    </div>`;
  },
  mount: () => {
    const opts = ['hsts', 'csp', 'xcto', 'xfo', 'rp'];
    $('#hgo').onclick = () => {
      const checked = opts.filter(id => $('#h_' + id).checked);
      const missing = opts.filter(id => !$('#h_' + id).checked);
      const names = { hsts: 'Strict-Transport-Security', csp: 'Content-Security-Policy', xcto: 'X-Content-Type-Options', xfo: 'X-Frame-Options', rp: 'Referrer-Policy' };
      $('#hresult').innerHTML = missing.length
        ? `<div class="sim-result vuln"><b>${checked.length}/${opts.length} selected.</b><br>Missing: ${missing.map(m => names[m]).join(', ')}.<br>Every one of these is a real header the scanner itself checks for on your live scans.</div>`
        : `<div class="sim-result safe"><b>All five selected.</b> That's the same baseline set this platform's scanner checks for on every standard/advanced scan.</div>`;
    };
  }
};

LEARN.validation = {
  html: () => `<div class="box" style="max-width:560px">
    <p class="hint" style="margin-bottom:10px">This mock "upload a profile picture" field only checks the file extension in the name — a very common, broken validation shortcut. Try to slip something past it.</p>
    <div class="field"><label>Filename</label><input id="fn" type="text" placeholder="photo.jpg"></div>
    <button class="btn primary" id="fgo">Upload</button>
    <div id="fresult"></div>
   </div>`,
  mount: () => {
    $('#fgo').onclick = () => {
      const name = $('#fn').value.trim();
      const looksImage = /\.(jpe?g|png|gif)$/i.test(name);
      const hasDoubleExt = /\.(php|phtml|asp|aspx|jsp|exe|sh)\.?(jpe?g|png|gif)?$/i.test(name) || /\.(php|phtml|asp|aspx|jsp|exe|sh)$/i.test(name.split('.').slice(0, -1).join('.') + '.x');
      const nullByteOrTraversal = name.includes('../') || name.includes('..\\') || name.includes('%00');
      const accepted = looksImage || (/\.(php|phtml|asp|aspx|jsp)\./i.test(name));
      if (nullByteOrTraversal) {
        $('#fresult').innerHTML = `<div class="sim-result vuln"><b>Path traversal characters accepted.</b><br>A validator that only checks the extension does nothing to stop "../" sequences that write outside the intended folder.<br><br><b>Fix:</b> strip/reject path separators, generate your own filename server-side, and never trust the client-supplied name for storage paths.</div>`;
      } else if (/\.(php\d?|phtml|asp|aspx|jsp)\.(jpe?g|png|gif)$/i.test(name)) {
        $('#fresult').innerHTML = `<div class="sim-result vuln"><b>Uploaded as "${esc(name)}" — accepted.</b><br>Extension-only checks are easily bypassed with a double extension; depending on server config, this file could still execute as code.<br><br><b>Fix:</b> validate the actual file content (magic bytes), store uploads outside the web root, and serve them with a content-type that can't execute.</div>`;
      } else if (looksImage) {
        $('#fresult').innerHTML = `<div class="sim-result safe">Accepted as a normal image — no issue demonstrated with this filename. Try something like <span class="mono">shell.php.jpg</span> or <span class="mono">../../config.php</span>.</div>`;
      } else {
        $('#fresult').innerHTML = `<div class="sim-result safe">Rejected — doesn't look like an image and didn't match a known bypass pattern either.</div>`;
      }
    };
  }
};

LEARN.tls = {
  html: () => {
    const cases = [
      { id: 1, report: 'Protocol: TLS 1.0\nCipher: RC4-SHA\nCertificate: valid, expires in 40 days\nHSTS: present', issue: 'Outdated protocol/cipher (TLS 1.0 and RC4 are both deprecated/broken).' },
      { id: 2, report: 'Protocol: TLS 1.3\nCipher: TLS_AES_128_GCM_SHA256\nCertificate: expired 3 days ago\nHSTS: present', issue: 'Expired certificate.' },
      { id: 3, report: 'Protocol: TLS 1.3\nCipher: TLS_AES_256_GCM_SHA384\nCertificate: valid, expires in 200 days\nHSTS: missing\nPage loads a script from http://cdn.example.com (mixed content)', issue: 'Mixed content (HTTP resource on an HTTPS page) and missing HSTS.' },
      { id: 4, report: 'Protocol: TLS 1.3\nCipher: TLS_AES_128_GCM_SHA256\nCertificate: valid, expires in 85 days\nHSTS: present, max-age=31536000', issue: 'None — this one looks healthy.' },
    ];
    return `<div class="box" style="max-width:600px">
     <p class="hint" style="margin-bottom:14px">Four sample connection reports. For each, decide: is something wrong, and what?</p>
     ${cases.map(c => `<div class="box" style="margin-bottom:14px"><div class="mock-box">${esc(c.report)}</div>
       <button class="btn sm" data-reveal="${c.id}">Reveal diagnosis</button><div id="tls-${c.id}" class="hint" style="margin-top:8px"></div></div>`).join('')}
    </div>`;
  },
  mount: () => {
    const issues = { 1: 'Outdated protocol/cipher (TLS 1.0 and RC4 are both deprecated/broken).', 2: 'Expired certificate.', 3: 'Mixed content (HTTP resource on an HTTPS page) and missing HSTS.', 4: 'None — this one looks healthy.' };
    document.querySelectorAll('[data-reveal]').forEach(b => b.onclick = () => {
      const id = b.dataset.reveal;
      $('#tls-' + id).innerHTML = `<b>${id === '4' ? 'Healthy:' : 'Issue:'}</b> ${issues[id]}`;
    });
  }
};

PAGES['learn-module'] = {
  title: 'Learning Lab',
  load: q => ({ topic: q.get('topic') }),
  html: ({ topic }) => {
    const meta = LEARN_TOPICS.find(t => t.id === topic);
    const mod = LEARN[topic];
    if (!meta || !mod) return `<div class="box"><h1>Exercise not found</h1><a class="btn" href="?p=learn" data-link>Back to Learning Lab</a></div>`;
    return `<div class="ph"><a class="hint" href="?p=learn" data-link>&larr; Learning Lab</a><h1 style="margin-top:6px">${esc(meta.title)}</h1>
     <p class="mu">${esc(meta.blurb)} <span class="badge ${meta.real ? 'low' : 'medium'}" style="margin-left:6px">${meta.real ? 'Real, privacy-safe lookup' : 'Simulation — isolated, no real target'}</span></p></div>
     ${meta.real ? '' : LEGAL_NOTE}
     ${renderSteps(mod.steps)}
     ${mod.html()}`;
  },
  mount: ({ topic }) => { bindRowLinks(); const mod = LEARN[topic]; if (mod) mod.mount(); }
};

/* ---------- team / agency accounts ---------- */
function inviteLink(token) {
  return `${location.origin}${location.pathname}?p=accept-invite&token=${encodeURIComponent(token)}`;
}

PAGES.team = {
  title: 'Team',
  load: async () => {
    const [team, owner] = await Promise.all([
      sb.rpc('lab_my_team'),
      sb.rpc('lab_effective_owner', { p_user: S.user.id }),
    ]);
    const rows = team.data || [];
    const isOwner = !owner.data || owner.data === S.user.id;
    return { rows, isOwner };
  },
  html: ({ rows, isOwner }) => {
    const members = rows.filter(r => !r.is_owner);
    const ownerRow = rows.find(r => r.is_owner);
    return `<div class="ph"><h1>Team</h1><p>Share one BLACKGLASS account — credits, targets, scans, and OSINT lookups all draw on the same pool.</p></div>
    ${isOwner ? `
    <div class="box" style="max-width:600px;margin-bottom:20px">
     <h3>Invite a teammate</h3>
     <p class="hint" style="margin-bottom:14px">They'll sign in or sign up on BLACKGLASS with this email, then open the link below to join your account.</p>
     <form id="inviteForm">
      <div class="alert er form-error" role="alert" hidden></div>
      <div class="field"><label for="inviteEmail">Email address</label><input id="inviteEmail" type="text" placeholder="teammate@example.com"></div>
      <button class="btn primary" type="submit" data-busy="Creating invite">Create invite link</button>
     </form>
     <div id="inviteResult" hidden style="margin-top:14px">
      <div class="field"><label>Share this link</label><input id="inviteLinkBox" type="text" readonly></div>
      <button class="btn sm" id="copyInvite">Copy link</button>
     </div>
    </div>` : ''}
    <div class="box">
     <h3 style="margin-bottom:12px">${isOwner ? 'Your team' : 'Shared account'}</h3>
     ${!isOwner ? `<p class="hint" style="margin-bottom:12px">You're a member of ${esc((ownerRow || {}).email || "another user's")} account. Credits, scans and lookups you make here draw on their shared pool.</p>` : ''}
     ${members.length ? `<table class="tbl"><thead><tr><th>Email</th><th>Role</th><th>Joined</th>${isOwner ? '<th></th>' : ''}</tr></thead><tbody>
       ${members.map(m => `<tr><td>${esc(m.email)}</td><td>${esc(m.role)}</td><td>${fdate(m.joined_at)}</td>${isOwner ? `<td><button class="btn sm" data-remove="${m.member_user_id}">Remove</button></td>` : ''}</tr>`).join('')}
     </tbody></table>` : `<p class="empty">${isOwner ? 'No teammates yet — invite one above.' : 'No other members on this account yet.'}</p>`}
    </div>`;
  },
  mount: ({ isOwner }) => {
    if (isOwner) {
      const f = $('#inviteForm');
      f.addEventListener('submit', async e => {
        e.preventDefault();
        const box = $('.form-error', f), btn = $('button[type=submit]', f);
        box.hidden = true;
        const email = $('#inviteEmail', f).value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { box.textContent = 'Enter a valid email address.'; box.hidden = false; return; }
        btn.disabled = true; const label = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> Creating invite';
        const { data: token, error } = await sb.rpc('lab_create_invite', { p_email: email });
        btn.disabled = false; btn.innerHTML = label;
        if (error) { box.textContent = error.message || 'Could not create the invite.'; box.hidden = false; return; }
        $('#inviteLinkBox').value = inviteLink(token);
        $('#inviteResult').hidden = false;
        f.reset();
      });
      $('#copyInvite').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText($('#inviteLinkBox').value); toast('Link copied.', 'ok'); }
        catch (_) { $('#inviteLinkBox').select(); toast('Select and copy the link.', ''); }
      });
      document.querySelectorAll('[data-remove]').forEach(btn => btn.addEventListener('click', async () => {
        if (!confirm('Remove this teammate? They will lose access to the shared account.')) return;
        const { error } = await sb.rpc('lab_remove_team_member', { p_member: btn.dataset.remove });
        if (error) toast(error.message || 'Could not remove teammate.', 'er'); else { toast('Teammate removed.', 'ok'); go('team', {}, true); }
      }));
    }
  }
};

PAGES['api-keys'] = {
  title: 'API & Webhooks',
  load: async () => {
    const [keys, hooks] = await Promise.all([
      sb.from('lab_api_keys').select('id,name,key_prefix,created_at,last_used_at,revoked').order('created_at', { ascending: false }),
      sb.from('lab_webhooks').select('id,url,active,created_at,last_delivery_at,last_status').order('created_at', { ascending: false }),
    ]);
    return { keys: keys.data || [], hooks: hooks.data || [] };
  },
  html: ({ keys, hooks }) => {
    const apiBase = `${CONFIG.SUPABASE_URL}/functions/v1/api`;
    return `<div class="ph"><h1>API &amp; Webhooks</h1><p>Trigger scans and read results programmatically, and get a signed notification when a scan completes.</p></div>

    <div class="box" style="margin-bottom:20px">
     <h3 style="margin-bottom:10px">Using the API</h3>
     <p class="hint" style="margin-bottom:10px">Authenticate with <code>Authorization: Bearer &lt;your key&gt;</code>. Actions: <code>scan</code>, <code>list_scans</code>, <code>get_scan</code>.</p>
     <pre style="background:var(--s2);border:1px solid var(--line);border-radius:10px;padding:14px;overflow-x:auto;font-size:12.5px;line-height:1.6" class="mono">curl -X POST ${esc(apiBase)} \\
  -H "Authorization: Bearer bgk_xxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{"action":"scan","url":"https://example.com","profile":"standard","authorized":true}'</pre>
    </div>

    <div class="box" style="max-width:600px;margin-bottom:20px">
     <h3>Generate an API key</h3>
     <form id="keyForm">
      <div class="alert er form-error" role="alert" hidden></div>
      <div class="field"><label for="keyName">Name</label><input id="keyName" type="text" maxlength="80" placeholder="e.g. CI pipeline"></div>
      <button class="btn primary" type="submit" data-busy="Generating">Generate key</button>
     </form>
     <div id="keyResult" hidden style="margin-top:14px">
      <div class="field"><label>Copy this key now — it won't be shown again</label><input id="keyBox" type="text" readonly class="mono"></div>
      <button class="btn sm" id="copyKey">Copy key</button>
     </div>
    </div>
    <div class="box" style="margin-bottom:20px">
     <h3 style="margin-bottom:12px">Your API keys</h3>
     ${keys.length ? `<table class="tbl"><thead><tr><th>Name</th><th>Key</th><th>Created</th><th>Last used</th><th>Status</th><th></th></tr></thead><tbody>
      ${keys.map(k => `<tr>
        <td>${esc(k.name)}</td><td class="mono">${esc(k.key_prefix)}&hellip;</td><td>${fdate(k.created_at)}</td>
        <td>${k.last_used_at ? fdate(k.last_used_at) : '<span class="mu">Never</span>'}</td>
        <td><span class="badge ${k.revoked ? 'unavailable' : 'completed'}">${k.revoked ? 'Revoked' : 'Active'}</span></td>
        <td>${k.revoked ? '' : `<button class="btn sm" data-revoke-key="${k.id}">Revoke</button>`}</td>
      </tr>`).join('')}
     </tbody></table>` : '<p class="empty">No API keys yet.</p>'}
    </div>

    <div class="box" style="max-width:600px;margin-bottom:20px">
     <h3>Add a webhook</h3>
     <form id="hookForm">
      <div class="alert er form-error" role="alert" hidden></div>
      <div class="field"><label for="hookUrl">Endpoint URL</label><input id="hookUrl" type="text" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://your-app.example.com/webhooks/blackglass"></div>
      <button class="btn primary" type="submit" data-busy="Adding">Add webhook</button>
     </form>
     <div id="hookResult" hidden style="margin-top:14px">
      <div class="field"><label>Signing secret — copy this now, it won't be shown again</label><input id="hookSecretBox" type="text" readonly class="mono"></div>
      <p class="hint" style="margin-bottom:8px">Every delivery includes an <code>X-BlackGlass-Signature: sha256=&lt;hex&gt;</code> header — an HMAC-SHA256 of the raw JSON body using this secret. Verify it before trusting the payload.</p>
      <button class="btn sm" id="copyHookSecret">Copy secret</button>
     </div>
    </div>
    <div class="box">
     <h3 style="margin-bottom:12px">Your webhooks</h3>
     ${hooks.length ? `<table class="tbl"><thead><tr><th>URL</th><th>Status</th><th>Last delivery</th><th>Last result</th><th></th></tr></thead><tbody>
      ${hooks.map(h => `<tr>
        <td class="mono" style="word-break:break-all">${esc(h.url)}</td>
        <td><span class="badge ${h.active ? 'completed' : 'unavailable'}">${h.active ? 'Active' : 'Paused'}</span></td>
        <td>${h.last_delivery_at ? fdate(h.last_delivery_at) : '<span class="mu">Never</span>'}</td>
        <td>${h.last_status ? esc(h.last_status) : '<span class="mu">—</span>'}</td>
        <td><div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn sm" data-toggle-hook="${h.id}" data-active="${h.active}">${h.active ? 'Pause' : 'Resume'}</button>
          <button class="btn sm" data-del-hook="${h.id}">Delete</button>
        </div></td>
      </tr>`).join('')}
     </tbody></table>` : '<p class="empty">No webhooks yet — add one above.</p>'}
    </div>`;
  },
  mount: () => {
    const kf = $('#keyForm');
    kf.addEventListener('submit', async e => {
      e.preventDefault();
      const box = $('.form-error', kf), btn = $('button[type=submit]', kf);
      box.hidden = true;
      const name = $('#keyName').value.trim();
      btn.disabled = true; const label0 = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> Generating';
      const { data: raw, error } = await sb.rpc('lab_create_api_key', { p_name: name || null });
      btn.disabled = false; btn.innerHTML = label0;
      if (error) { box.textContent = error.message || 'Could not create the key.'; box.hidden = false; return; }
      $('#keyBox').value = raw;
      $('#keyResult').hidden = false;
      kf.reset();
    });
    $('#copyKey')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('#keyBox').value); toast('Key copied.', 'ok'); }
      catch (_) { $('#keyBox').select(); toast('Select and copy the key.', ''); }
    });
    document.querySelectorAll('[data-revoke-key]').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Revoke this API key? Any integration using it will stop working immediately.')) return;
      const { error } = await sb.from('lab_api_keys').update({ revoked: true }).eq('id', btn.dataset.revokeKey);
      if (error) toast(error.message || 'Could not revoke key.', 'er'); else { toast('Key revoked.', 'ok'); go('api-keys', {}, true); }
    }));

    const hf = $('#hookForm');
    hf.addEventListener('submit', async e => {
      e.preventDefault();
      const box = $('.form-error', hf), btn = $('button[type=submit]', hf);
      box.hidden = true;
      const url = $('#hookUrl').value.trim();
      if (!/^https?:\/\/.+/i.test(url)) { box.textContent = 'Enter a full URL starting with http:// or https://.'; box.hidden = false; return; }
      btn.disabled = true; const label0 = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> Adding';
      const { data, error } = await sb.from('lab_webhooks').insert({ url, active: true }).select('secret').maybeSingle();
      btn.disabled = false; btn.innerHTML = label0;
      if (error) { box.textContent = error.message || 'Could not add the webhook.'; box.hidden = false; return; }
      $('#hookSecretBox').value = data.secret;
      $('#hookResult').hidden = false;
      hf.reset();
    });
    $('#copyHookSecret')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('#hookSecretBox').value); toast('Secret copied.', 'ok'); }
      catch (_) { $('#hookSecretBox').select(); toast('Select and copy the secret.', ''); }
    });
    document.querySelectorAll('[data-toggle-hook]').forEach(btn => btn.addEventListener('click', async () => {
      const active = btn.dataset.active === 'true';
      const { error } = await sb.from('lab_webhooks').update({ active: !active }).eq('id', btn.dataset.toggleHook);
      if (error) toast(error.message || 'Could not update webhook.', 'er'); else go('api-keys', {}, true);
    }));
    document.querySelectorAll('[data-del-hook]').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Delete this webhook?')) return;
      const { error } = await sb.from('lab_webhooks').delete().eq('id', btn.dataset.delHook);
      if (error) toast(error.message || 'Could not delete webhook.', 'er'); else { toast('Webhook deleted.', 'ok'); go('api-keys', {}, true); }
    }));
  }
};

PAGES.branding = {
  title: 'Branding',
  load: async () => {
    BRANDING_CACHE = null; // always show the latest on this page, even right after a save elsewhere
    return getBranding();
  },
  html: (b) => `<div class="ph"><h1>Branding</h1><p>Put your own name, logo and color on printed/PDF reports and JSON exports — handy if you're running BLACKGLASS for clients.</p></div>
   <div class="box" style="max-width:520px">
    <form id="brandForm">
     <div class="alert er form-error" role="alert" hidden></div>
     <div class="field"><label for="bName">Brand name</label><input id="bName" type="text" maxlength="80" placeholder="BLACKGLASS" value="${esc(b.brand_name || '')}"></div>
     <div class="field"><label for="bLogo">Logo URL (optional)</label><input id="bLogo" type="text" placeholder="https://your-site.com/logo.png" value="${esc(b.logo_url || '')}"></div>
     <div class="field"><label for="bColor">Accent color</label>
      <div style="display:flex;align-items:center;gap:10px">
       <input id="bColor" type="color" value="${esc(b.accent_color || '#1f7986')}" style="width:52px;height:36px;padding:2px;background:none;border:1px solid var(--line);border-radius:8px">
       <span class="swatch" id="bSwatch" style="background:${esc(b.accent_color || '#1f7986')}"></span>
       <span class="mono mu" id="bColorHex">${esc(b.accent_color || '#1f7986')}</span>
      </div></div>
     <button class="btn primary" type="submit" data-busy="Saving">Save branding</button>
    </form>
   </div>
   <p class="hint" style="margin-top:14px;max-width:520px">Applies to the printed/PDF view and the \`generated_by\` field in JSON exports of scan and OSINT reports. Leave brand name blank to use BLACKGLASS.</p>`,
  mount: () => {
    const f = $('#brandForm');
    const color = $('#bColor');
    color.addEventListener('input', () => { $('#bSwatch').style.background = color.value; $('#bColorHex').textContent = color.value; });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const box = $('.form-error', f), btn = $('button[type=submit]', f);
      box.hidden = true;
      btn.disabled = true; const label0 = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> Saving';
      const { error } = await sb.rpc('lab_set_branding', {
        p_brand_name: $('#bName').value.trim() || null,
        p_accent_color: color.value,
        p_logo_url: $('#bLogo').value.trim() || null,
      });
      btn.disabled = false; btn.innerHTML = label0;
      if (error) { box.textContent = error.message || 'Could not save branding.'; box.hidden = false; return; }
      BRANDING_CACHE = null;
      toast('Branding saved.', 'ok');
    });
  }
};

PAGES['accept-invite'] = {
  title: 'Join Team',
  load: async q => {
    const token = q.get('token');
    if (!token) return { ok: false, error: 'This invite link is missing its token.' };
    const { error } = await sb.rpc('lab_accept_invite', { p_token: token });
    if (error) return { ok: false, error: error.message || 'This invite could not be accepted.' };
    return { ok: true };
  },
  html: ({ ok, error }) => `<div class="box" style="max-width:480px">
   ${ok
     ? `<h1 style="font-size:22px;margin-bottom:8px">You're on the team</h1><p class="mu" style="margin-bottom:16px">Your scans, OSINT lookups and credits now share that account's pool.</p><a class="btn primary" href="?p=dashboard" data-link>Go to dashboard</a>`
     : `<h1 style="font-size:22px;margin-bottom:8px">Couldn't join</h1><p class="mu" style="margin-bottom:16px">${esc(error)}</p><a class="btn" href="?p=dashboard" data-link>Go to dashboard</a>`}
  </div>`
};

/* ---------- Payload Library: reference content only ----------
   Pure educational/reference material — vulnerability classes, how they
   work, authorized testing methodology, detection, and prevention. There
   is deliberately no field anywhere in this page for a live target URL,
   and nothing here executes a request against anything. Content and the
   Free/Premium split are fetched from the backend (payload_library_list /
   payload_library_get), which enforces the gating server-side — a
   non-Premium account is never actually sent the premium fields, not just
   shown a styled-over version of them. */
const PAYLOAD_CATEGORIES = [
  ['sqli', 'SQL Injection'], ['xss', 'Cross-Site Scripting (XSS)'], ['csrf', 'Cross-Site Request Forgery (CSRF)'],
  ['cmdi', 'Command Injection'], ['path', 'Directory Traversal'], ['authn', 'Authentication Security'],
  ['bruteforce', 'Brute-force Security Testing'], ['server', 'Server Security Assessment'], ['api', 'API Security Testing'],
  ['upload', 'File Upload Testing'], ['misconfig', 'Security Misconfiguration'], ['inputval', 'Input Validation Testing'],
  ['session', 'Session Management Testing'], ['infodisc', 'Information Disclosure'],
];
const PAYLOAD_CAT_NAME = Object.fromEntries(PAYLOAD_CATEGORIES);

// Favorites are a per-device convenience, not account data worth a backend
// table and RLS policy for — stored the same way the theme preference is.
function payloadFavorites() {
  try { return new Set(JSON.parse(localStorage.getItem('bg_payload_favs') || '[]')); } catch { return new Set(); }
}
function togglePayloadFavorite(id) {
  const favs = payloadFavorites();
  favs.has(id) ? favs.delete(id) : favs.add(id);
  try { localStorage.setItem('bg_payload_favs', JSON.stringify([...favs])); } catch { /* ignore (private browsing, etc.) */ }
  return favs;
}

PAGES.payloads = {
  title: 'Payload Library',
  load: async () => {
    const { data, error } = await sb.rpc('payload_library_list');
    return { entries: data || [], error: error ? (error.message || 'Could not load the Payload Library.') : null };
  },
  html: ({ entries, error }) => `<div class="ph"><h1>Payload Library</h1><p>Reference material for common vulnerability classes — what each one is, how it's authorized-tested, how it's detected, and how it's fixed. Not a tool that runs anything: there's no target field here.</p></div>
   ${error ? `<div class="alert er">${esc(error)}</div>` : `
   <div class="lib-search"><input type="text" id="libSearch" placeholder="Search payload library…"></div>
   <div class="lib-cats" id="libCats">
    <button type="button" data-cat="" class="active">All</button>
    <button type="button" data-cat="__fav">${ICON.starFilled} Favorites</button>
    ${PAYLOAD_CATEGORIES.map(([id, name]) => `<button type="button" data-cat="${id}">${esc(name)}</button>`).join('')}
   </div>
   <div class="grid" id="libGrid">${renderLibGrid(entries, payloadFavorites())}</div>
   `}`,
  mount: ({ entries }) => {
    if (!entries) return;
    const grid = $('#libGrid'), search = $('#libSearch'), cats = $('#libCats');
    let activeCat = '';
    function refresh() {
      const favs = payloadFavorites();
      const q = (search.value || '').trim().toLowerCase();
      let list = entries;
      if (activeCat === '__fav') list = list.filter(e => favs.has(e.id));
      else if (activeCat) list = list.filter(e => e.category === activeCat);
      if (q) list = list.filter(e => e.name.toLowerCase().includes(q) || e.vulnerability.toLowerCase().includes(q) || (PAYLOAD_CAT_NAME[e.category] || '').toLowerCase().includes(q));
      grid.innerHTML = renderLibGrid(list, favs);
      bindFavButtons();
    }
    function bindFavButtons() {
      grid.querySelectorAll('.fav-btn').forEach(btn => {
        btn.onclick = (ev) => {
          ev.preventDefault(); ev.stopPropagation();
          const favs = togglePayloadFavorite(btn.dataset.id);
          btn.classList.toggle('active', favs.has(btn.dataset.id));
          btn.innerHTML = favs.has(btn.dataset.id) ? ICON.starFilled : ICON.star;
          if (activeCat === '__fav') refresh();
        };
      });
    }
    search.oninput = refresh;
    cats.querySelectorAll('button').forEach(b => {
      b.onclick = () => { activeCat = b.dataset.cat; cats.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); refresh(); };
    });
    bindFavButtons();
  }
};
function renderLibGrid(entries, favs) {
  if (!entries.length) return `<p class="empty">No payloads match that search.</p>`;
  return entries.map(e => `<a class="box c6 lib-card" href="?p=payload-detail&id=${esc(e.id)}" data-link>
    <button type="button" class="fav-btn${favs.has(e.id) ? ' active' : ''}" data-id="${esc(e.id)}" aria-label="Toggle favorite">${favs.has(e.id) ? ICON.starFilled : ICON.star}</button>
    <div class="cat">${esc(PAYLOAD_CAT_NAME[e.category] || e.category)}</div>
    <h3 style="margin:4px 0 6px;padding-right:24px">${esc(e.name)}</h3>
    <div class="badges"><span class="badge ${esc(e.tier)}">${esc(e.tier)}</span><span class="badge ${esc(e.risk)}">${esc(e.risk)}</span></div>
    <p class="mu" style="margin:0">${esc(e.vulnerability)}</p>
   </a>`).join('');
}

PAGES['payload-detail'] = {
  title: 'Payload',
  load: async q => {
    const id = q.get('id') || '';
    const { data, error } = await sb.rpc('payload_library_get', { p_id: id });
    const entry = data && data[0];
    return { entry, error: error ? (error.message || 'Could not load this entry.') : (entry ? null : 'This payload entry was not found.') };
  },
  html: ({ entry, error }) => {
    if (error || !entry) return `<div class="box"><h1>Not found</h1><p class="mu">${esc(error || 'This payload entry does not exist.')}</p></div>`;
    const favs = payloadFavorites();
    const field = (label, value) => value ? `<div class="lib-field"><h4>${esc(label)}</h4><p style="margin:0">${esc(value)}</p></div>` : '';
    return `<div class="ph" style="position:relative">
      <button type="button" class="fav-btn${favs.has(entry.id) ? ' active' : ''}" id="favBtn" data-id="${esc(entry.id)}" style="position:absolute;top:0;right:0" aria-label="Toggle favorite">${favs.has(entry.id) ? ICON.starFilled : ICON.star}</button>
      <div class="cat">${esc(PAYLOAD_CAT_NAME[entry.category] || entry.category)}</div>
      <h1 style="margin:4px 0 8px">${esc(entry.name)}</h1>
      <div class="badges"><span class="badge ${esc(entry.tier)}">${esc(entry.tier)}</span><span class="badge ${esc(entry.risk)}">${esc(entry.risk)} risk</span></div>
     </div>
     <div class="box" style="margin-bottom:16px"><h4 style="margin:0 0 6px;font-size:13px;font-weight:600;color:var(--mu)">Vulnerability being investigated</h4><p style="margin:0">${esc(entry.vulnerability)}</p></div>
     <div class="box" style="margin-bottom:16px">
      ${field('Technical explanation', entry.technical_explanation)}
      ${field('Detection methods', entry.detection_methods)}
      ${field('Prevention & remediation', entry.prevention)}
     </div>
     ${entry.locked ? `
     <div class="lib-locked">${ICON.lock}<div><b>The rest of this entry is Premium.</b></div><p class="mu" style="margin:6px 0 0">How it works, authorized testing instructions, expected results, and the educational code example are part of the Premium tier.</p>
      <a class="btn primary" href="${esc(CONFIG.ACCESS_APP_URL)}?p=dashboard">Upgrade to Premium</a>
     </div>` : `
     <div class="box" style="margin-bottom:16px">
      ${field('How the test works', entry.how_it_works)}
      ${field('Authorized testing instructions', entry.authorized_testing_instructions)}
      ${field('Expected results', entry.expected_results)}
     </div>
     ${entry.educational_example ? `<div class="lib-field"><h4>Educational example</h4><div class="lib-example"><button type="button" class="btn sm copy-btn" id="copyEx">${ICON.copy} Copy</button><code id="exCode">${esc(entry.educational_example)}</code></div></div>` : ''}
     `}`;
  },
  mount: ({ entry }) => {
    if (!entry) return;
    const fav = $('#favBtn');
    if (fav) fav.onclick = () => {
      const favs = togglePayloadFavorite(fav.dataset.id);
      fav.classList.toggle('active', favs.has(fav.dataset.id));
      fav.innerHTML = favs.has(fav.dataset.id) ? ICON.starFilled : ICON.star;
    };
    const copyBtn = $('#copyEx');
    if (copyBtn) copyBtn.onclick = async () => {
      try { await navigator.clipboard.writeText($('#exCode').textContent); toast('Copied to clipboard.', 'ok'); }
      catch { toast('Could not copy — select the text manually.', 'er'); }
    };
  }
};

/* ---------- Bug Bounty Programs ---------- */
function linesToArray(text) { return (text || '').split('\n').map(s => s.trim()).filter(Boolean); }
function arrayToLines(arr) { return (arr || []).join('\n'); }
function bbRulesList(arr) { return (arr && arr.length) ? `<ul class="bb-rules">${arr.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : '<p class="mu" style="margin:4px 0 0">None listed.</p>'; }
const BB_STATUS_LABEL = { draft: 'Draft', active: 'Active', paused: 'Paused', closed: 'Closed' };

PAGES['bb-programs'] = {
  title: 'Bug Bounty Programs',
  load: async () => {
    const { data, error } = await sb.from('bb_programs')
      .select('id, company_name, program_name, summary, status, created_at')
      .eq('status', 'active').order('created_at', { ascending: false });
    return { programs: data || [], error: error ? (error.message || 'Could not load bug bounty programs.') : null };
  },
  html: ({ programs, error }) => `<div class="ph"><h1>Bug Bounty Programs</h1><p>Companies list their own scope, eligibility rules, and rules of engagement here. Anything an active program marks out-of-scope is automatically blocked if you try to scan it.</p></div>
   <a class="btn block" href="?p=bb-my-programs" data-link style="margin-bottom:16px">${ICON.flag} List your own program</a>
   ${error ? `<div class="alert er">${esc(error)}</div>` : !programs.length ? '<p class="empty">No active bug bounty programs listed yet.</p>' : `
   <div class="grid">
    ${programs.map(p => `<a class="box c6 bb-card" href="?p=bb-program-detail&id=${esc(p.id)}" data-link>
      <div class="co">${esc(p.company_name)}</div>
      <h3 style="margin:4px 0 6px">${esc(p.program_name)}</h3>
      <span class="badge ${esc(p.status)}">${esc(BB_STATUS_LABEL[p.status] || p.status)}</span>
      ${p.summary ? `<p class="mu" style="margin:8px 0 0">${esc(p.summary)}</p>` : ''}
     </a>`).join('')}
   </div>`}`
};

PAGES['bb-program-detail'] = {
  title: 'Program',
  load: async q => {
    const id = q.get('id') || '';
    const [{ data: program, error: pErr }, { data: scope }] = await Promise.all([
      sb.from('bb_programs').select('*').eq('id', id).maybeSingle(),
      sb.from('bb_program_scope').select('*').eq('program_id', id).order('created_at', { ascending: true }),
    ]);
    return { program, scope: scope || [], error: pErr ? (pErr.message || 'Could not load this program.') : (program ? null : 'This program was not found, or is not currently active.') };
  },
  html: ({ program, scope, error }) => {
    if (error || !program) return `<div class="box"><h1>Not found</h1><p class="mu">${esc(error || 'This program does not exist.')}</p></div>`;
    return `<div class="ph">
      <div class="co">${esc(program.company_name)}</div>
      <h1 style="margin:4px 0 8px">${esc(program.program_name)}</h1>
      <span class="badge ${esc(program.status)}">${esc(BB_STATUS_LABEL[program.status] || program.status)}</span>
     </div>
     ${program.summary ? `<div class="box" style="margin-bottom:16px">${esc(program.summary)}</div>` : ''}
     <div class="box" style="margin-bottom:16px">
      <h4 style="margin:0;font-size:13px;font-weight:600;color:var(--mu)">Eligibility requirements</h4>
      ${bbRulesList(program.eligibility_rules)}
     </div>
     <div class="box" style="margin-bottom:16px">
      <h4 style="margin:0;font-size:13px;font-weight:600;color:var(--mu)">Rules of engagement</h4>
      ${bbRulesList(program.rules_of_engagement)}
     </div>
     ${program.required_submission_info ? `<div class="box" style="margin-bottom:16px"><h4 style="margin:0 0 6px;font-size:13px;font-weight:600;color:var(--mu)">Required submission information</h4><p style="margin:0">${esc(program.required_submission_info)}</p></div>` : ''}
     ${program.reward_info ? `<div class="box" style="margin-bottom:16px"><h4 style="margin:0 0 6px;font-size:13px;font-weight:600;color:var(--mu)">Rewards</h4><p style="margin:0">${esc(program.reward_info)}</p></div>` : ''}
     ${program.safe_harbor_statement ? `<div class="box" style="margin-bottom:16px"><h4 style="margin:0 0 6px;font-size:13px;font-weight:600;color:var(--mu)">Safe harbor</h4><p style="margin:0">${esc(program.safe_harbor_statement)}</p></div>` : ''}
     ${program.contact_email ? `<div class="box" style="margin-bottom:16px"><h4 style="margin:0 0 6px;font-size:13px;font-weight:600;color:var(--mu)">Contact</h4><p style="margin:0">${esc(program.contact_email)}</p></div>` : ''}
     <div class="box">
      <h3 style="margin-bottom:10px">Scope</h3>
      <p class="hint" style="margin-bottom:10px">Only assets marked in-scope here can be scanned through BLACKGLASS — anything listed out-of-scope is blocked automatically the moment you try to add it as a target.</p>
      ${scope.length ? scope.map(s => `<div class="scope-row">
        <span class="val">${esc(s.asset_value)}</span>
        <span class="badge ${s.in_scope ? 'in_scope' : 'out_scope'}">${s.in_scope ? 'In scope' : 'Out of scope'}</span>
        <span class="mu" style="font-size:12px">${esc(s.asset_type.replace('_', ' '))}</span>
        ${s.notes ? `<span class="mu" style="width:100%;font-size:13px">${esc(s.notes)}</span>` : ''}
       </div>`).join('') : '<p class="empty">No scope entries listed yet.</p>'}
     </div>`;
  }
};

PAGES['bb-my-programs'] = {
  title: 'My Programs',
  load: async () => {
    const { data, error } = await sb.from('bb_programs')
      .select('id, company_name, program_name, status, created_at')
      .eq('owner_id', S.user.id).order('created_at', { ascending: false });
    return { programs: data || [], error: error ? (error.message || 'Could not load your programs.') : null };
  },
  html: ({ programs, error }) => `<div class="ph"><h1>My Programs</h1><p>Programs you've listed. Set a program to Active to make it publicly browsable and start enforcing its scope against scans.</p></div>
   <a class="btn primary block" href="?p=bb-program-edit" data-link style="margin-bottom:16px">${ICON.plus} New program</a>
   ${error ? `<div class="alert er">${esc(error)}</div>` : !programs.length ? '<p class="empty">You haven\'t listed any programs yet.</p>' : `
   <div class="box" style="padding:0;overflow:hidden">
    <nav class="morelist">
    ${programs.map(p => `<a href="?p=bb-program-edit&id=${esc(p.id)}" data-link>
      ${ICON.flag}
      <span class="lbl"><span style="display:block;font-weight:600">${esc(p.program_name)}</span><span class="mu" style="display:block;font-size:13px">${esc(p.company_name)}</span></span>
      <span class="badge ${esc(p.status)}" style="flex:none">${esc(BB_STATUS_LABEL[p.status] || p.status)}</span>
      <span class="chev">${ICON.chev}</span>
     </a>`).join('')}
    </nav>
   </div>`}`
};

PAGES['bb-program-edit'] = {
  title: 'Edit Program',
  load: async q => {
    const id = q.get('id') || null;
    if (!id) return { id: null, program: null, scope: [] };
    const [{ data: program, error: pErr }, { data: scope }] = await Promise.all([
      sb.from('bb_programs').select('*').eq('id', id).maybeSingle(),
      sb.from('bb_program_scope').select('*').eq('program_id', id).order('created_at', { ascending: true }),
    ]);
    return { id, program, scope: scope || [], error: pErr ? (pErr.message || 'Could not load this program.') : (program ? null : 'Program not found.') };
  },
  html: ({ id, program, scope, error }) => {
    if (id && (error || !program)) return `<div class="box"><h1>Not found</h1><p class="mu">${esc(error || 'This program does not exist, or is not yours to edit.')}</p></div>`;
    const p = program || {};
    return `<div class="ph"><h1>${id ? 'Edit program' : 'New program'}</h1><p>This becomes publicly browsable once its status is set to Active — and its scope list starts being enforced against scan targets the moment it's Active.</p></div>
    <div class="box" style="max-width:640px;margin-bottom:20px">
     <form id="progForm">
      <div class="alert er form-error" role="alert" hidden></div>
      <div class="field"><label for="pCompany">Company name</label><input id="pCompany" type="text" maxlength="160" value="${esc(p.company_name || '')}" placeholder="e.g. Acme Sweden AB"></div>
      <div class="field"><label for="pName">Program name</label><input id="pName" type="text" maxlength="160" value="${esc(p.program_name || '')}" placeholder="e.g. Acme Public Bug Bounty Program"></div>
      <div class="field"><label for="pStatus">Status</label>
       <select id="pStatus">
        <option value="draft" ${p.status === 'draft' || !p.status ? 'selected' : ''}>Draft (not public)</option>
        <option value="active" ${p.status === 'active' ? 'selected' : ''}>Active (public, scope enforced)</option>
        <option value="paused" ${p.status === 'paused' ? 'selected' : ''}>Paused</option>
        <option value="closed" ${p.status === 'closed' ? 'selected' : ''}>Closed</option>
       </select></div>
      <div class="field"><label for="pSummary">Summary</label><textarea id="pSummary" maxlength="2000" placeholder="A short intro thanking researchers and summarizing the program.">${esc(p.summary || '')}</textarea></div>
      <div class="field"><label for="pElig">Eligibility requirements — one per line</label><textarea id="pElig" placeholder="You must be the first reporter of a vulnerability.&#10;The vulnerability must be a qualifying vulnerability.">${esc(arrayToLines(p.eligibility_rules))}</textarea></div>
      <div class="field"><label for="pRoe">Rules of engagement — one per line</label><textarea id="pRoe" placeholder="You must avoid tests that could cause degradation or interruption of service.&#10;You must not leak, manipulate, or destroy any user data.">${esc(arrayToLines(p.rules_of_engagement))}</textarea></div>
      <div class="field"><label for="pSubmit">Required submission information</label><textarea id="pSubmit" placeholder="A clear description, steps to reproduce, and screenshots or proof-of-concept as necessary.">${esc(p.required_submission_info || '')}</textarea></div>
      <div class="field"><label for="pReward">Reward info (optional)</label><textarea id="pReward" placeholder="Reward ranges by severity, or 'recognition only'.">${esc(p.reward_info || '')}</textarea></div>
      <div class="field"><label for="pSafe">Safe harbor statement (optional)</label><textarea id="pSafe" placeholder="Good-faith research under these rules will not result in legal action.">${esc(p.safe_harbor_statement || '')}</textarea></div>
      <div class="field"><label for="pContact">Contact email (optional)</label><input id="pContact" type="email" value="${esc(p.contact_email || '')}" placeholder="security@yourcompany.com"></div>
      <button class="btn primary block" type="submit" data-busy="Saving">${id ? 'Save changes' : 'Create program'}</button>
     </form>
     ${id ? `<button class="btn sm block" id="delProg" style="margin-top:10px">Delete program</button>` : ''}
    </div>
    ${id ? `<div class="box">
      <h3 style="margin-bottom:10px">Scope</h3>
      ${scope.length ? scope.map(s => `<div class="scope-row">
        <span class="val">${esc(s.asset_value)}</span>
        <span class="mu" style="font-size:12px">${esc(s.asset_type.replace('_', ' '))}</span>
        <span class="badge ${s.in_scope ? 'in_scope' : 'out_scope'}">${s.in_scope ? 'In scope' : 'Out of scope'}</span>
        <button type="button" class="btn sm" data-del-scope="${s.id}">${ICON.trash} Remove</button>
       </div>`).join('') : '<p class="empty">No scope entries yet — add one below.</p>'}
      <form id="scopeForm" class="scope-add">
       <div class="field"><label for="sAssetType">Type</label>
        <select id="sAssetType">
         <option value="domain">Exact domain</option>
         <option value="wildcard_domain" selected>Domain + subdomains</option>
         <option value="ip">IP / IP range</option>
         <option value="url">Specific URL</option>
         <option value="mobile_app">Mobile app</option>
         <option value="other">Other</option>
        </select></div>
       <div class="field"><label for="sAssetValue">Value</label><input id="sAssetValue" type="text" placeholder="example.com"></div>
       <div class="field"><label for="sInScope">Scope</label>
        <select id="sInScope"><option value="true">In scope</option><option value="false">Out of scope</option></select></div>
       <button class="btn sm" type="submit" data-busy="Adding">${ICON.plus} Add</button>
      </form>
     </div>` : `<div class="box"><p class="mu">Save the program first, then come back here to add in-scope and out-of-scope assets.</p></div>`}`;
  },
  mount: ({ id }) => {
    const f = $('#progForm');
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const box = $('.form-error', f), btn = $('button[type=submit]', f);
      box.hidden = true;
      const payload = {
        company_name: $('#pCompany').value.trim(),
        program_name: $('#pName').value.trim(),
        status: $('#pStatus').value,
        summary: $('#pSummary').value.trim() || null,
        eligibility_rules: linesToArray($('#pElig').value),
        rules_of_engagement: linesToArray($('#pRoe').value),
        required_submission_info: $('#pSubmit').value.trim() || null,
        reward_info: $('#pReward').value.trim() || null,
        safe_harbor_statement: $('#pSafe').value.trim() || null,
        contact_email: $('#pContact').value.trim() || null,
      };
      if (!payload.company_name || !payload.program_name) { box.textContent = 'Company name and program name are required.'; box.hidden = false; return; }
      btn.disabled = true; const lbl = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> Saving';
      if (id) {
        const { error } = await sb.from('bb_programs').update(payload).eq('id', id);
        btn.disabled = false; btn.innerHTML = lbl;
        if (error) { box.textContent = error.message || 'Could not save changes.'; box.hidden = false; return; }
        toast('Saved.', 'ok'); go('bb-program-edit', { id }, true);
      } else {
        const { data, error } = await sb.from('bb_programs').insert(payload).select('id').maybeSingle();
        btn.disabled = false; btn.innerHTML = lbl;
        if (error || !data) { box.textContent = (error && error.message) || 'Could not create the program.'; box.hidden = false; return; }
        toast('Program created.', 'ok'); go('bb-program-edit', { id: data.id }, true);
      }
    });
    $('#delProg')?.addEventListener('click', async () => {
      if (!confirm('Delete this program and its entire scope list? This cannot be undone.')) return;
      const { error } = await sb.from('bb_programs').delete().eq('id', id);
      if (error) toast(error.message || 'Could not delete program.', 'er'); else { toast('Program deleted.', 'ok'); go('bb-my-programs', {}, true); }
    });
    const sf = $('#scopeForm');
    sf?.addEventListener('submit', async e => {
      e.preventDefault();
      const value = $('#sAssetValue').value.trim();
      if (!value) { toast('Enter a value for this scope entry.', 'er'); return; }
      const btn = $('button[type=submit]', sf);
      btn.disabled = true; const lbl = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> Adding';
      const { error } = await sb.from('bb_program_scope').insert({
        program_id: id, asset_type: $('#sAssetType').value,
        asset_value: value.toLowerCase(), in_scope: $('#sInScope').value === 'true',
      });
      btn.disabled = false; btn.innerHTML = lbl;
      if (error) { toast(error.message || 'Could not add scope entry.', 'er'); return; }
      go('bb-program-edit', { id }, true);
    });
    document.querySelectorAll('[data-del-scope]').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Remove this scope entry?')) return;
      const { error } = await sb.from('bb_program_scope').delete().eq('id', btn.dataset.delScope);
      if (error) toast(error.message || 'Could not remove entry.', 'er'); else go('bb-program-edit', { id }, true);
    }));
  }
};

PAGES.more = {
  title: 'More',
  html: () => `<div class="ph"><h1>More</h1><p>Everything else, in one place.</p></div>
   <div class="box" style="padding:0;overflow:hidden">
    <nav class="morelist">
     <a href="?p=schedules" data-link>${ICON.calendar}<span class="lbl">Schedules</span><span class="chev">${ICON.chev}</span></a>
     <a href="?p=osint" data-link>${ICON.search}<span class="lbl">OSINT Recon</span><span class="chev">${ICON.chev}</span></a>
     <a href="?p=learn" data-link>${ICON.book}<span class="lbl">Learning Lab</span><span class="chev">${ICON.chev}</span></a>
     <a href="?p=payloads" data-link>${ICON.layers}<span class="lbl">Payload Library</span><span class="chev">${ICON.chev}</span></a>
     <a href="?p=attack-center" data-link>${ICON.scan}<span class="lbl">Attack Testing Center</span><span class="chev">${ICON.chev}</span></a>
     <a href="?p=bb-programs" data-link>${ICON.flag}<span class="lbl">Bug Bounty Programs</span><span class="chev">${ICON.chev}</span></a>
     <a href="?p=team" data-link>${ICON.users}<span class="lbl">Team</span><span class="chev">${ICON.chev}</span></a>
     <a href="?p=api-keys" data-link>${ICON.key}<span class="lbl">API &amp; Webhooks</span><span class="chev">${ICON.chev}</span></a>
     <a href="?p=branding" data-link>${ICON.palette}<span class="lbl">Branding</span><span class="chev">${ICON.chev}</span></a>
     <a href="?p=settings" data-link>${ICON.gear}<span class="lbl">Settings</span><span class="chev">${ICON.chev}</span></a>
    </nav>
   </div>
   <div class="box" style="margin-top:16px">
    <div class="user-chip"><span class="dot"></span><span id="moreEmail" style="word-break:break-all"></span></div>
    <a class="back-link" style="margin-top:12px" href="${esc(CONFIG.ACCESS_APP_URL)}?p=dashboard">&larr; Account &amp; Billing</a>
    <button class="btn sm block" id="lo">Log out</button>
   </div>`,
  mount: () => { const e = $('#moreEmail'); if (e) e.textContent = (S.user && S.user.email) || ''; }
};

PAGES.settings = {
  title: 'Settings',
  html: () => `<div class="ph"><h1>Settings</h1><p>Appearance and account.</p></div>
   <div class="box" style="margin-bottom:16px">
    <h3>Appearance</h3>
    <div class="toggle-row" role="group" aria-label="Theme">
     <button type="button" id="setDark" class="${currentTheme() === 'dark' ? 'active' : ''}">${ICON.moon} Dark</button>
     <button type="button" id="setLight" class="${currentTheme() === 'light' ? 'active' : ''}">${ICON.sun} Light</button>
    </div>
    <p class="hint">Applies instantly, and is remembered on this device.</p>
   </div>
   <div class="box">
    <h3>Account</h3>
    <dl class="kv"><dt>Email</dt><dd>${esc((S.user && S.user.email) || '')}</dd></dl>
    <p class="hint" style="margin-top:10px">Plan, billing and password changes are managed in <a href="${esc(CONFIG.ACCESS_APP_URL)}?p=dashboard">Account &amp; Billing</a>.</p>
   </div>`,
  mount: () => {
    $('#setDark').onclick = () => { setTheme('dark'); go('settings', {}, true); };
    $('#setLight').onclick = () => { setTheme('light'); go('settings', {}, true); };
  }
};

/* ---------- render ---------- */
let renderTok = 0;
async function render() {
  const tok = ++renderTok;
  const ok = await requireAuth();
  if (!ok) return;
  const { name, q } = route(), def = PAGES[name] || PAGES.dashboard;
  document.title = `${def.title} | BLACKGLASS`;
  $('#app').innerHTML = shell(name, def.title);
  const backBtn = $('#backBtn');
  if (backBtn) backBtn.onclick = () => go(backBtn.dataset.back || 'dashboard');
  $('#themeBtn').onclick = toggleTheme;
  const lo = $('#lo');
  if (lo) lo.onclick = async () => { await sb.auth.signOut(); location.href = CONFIG.ACCESS_APP_URL; };
  const wrap = $('#main .wrap');
  wrap.innerHTML = `<div style="padding:60px 0;text-align:center;color:var(--mu)"><span class="spin"></span></div>`;
  let data;
  try { data = def.load ? await def.load(q) : undefined; }
  catch (e) { if (tok !== renderTok) return; wrap.innerHTML = `<div class="box"><h1>Couldn't load this page</h1><p class="mu">Check your connection and try again.</p></div>`; return; }
  if (tok !== renderTok) return;
  wrap.innerHTML = def.html(data, q);
  if (def.mount) def.mount(data, q);
}

(async function init() {
  sb.auth.onAuthStateChange(() => {});
  render();
})();
})();
