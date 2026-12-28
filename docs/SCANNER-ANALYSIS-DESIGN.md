# Payload Compatibility & Vulnerability Analysis

## Goal

Make BLACKGLASS explain which vulnerability classes may be relevant to an authorized target, what safe evidence supports each finding, why the issue matters, and how an owner can remediate it. This is an evidence-led assessment feature, not an exploit runner.

## Required finding format

Every finding should include:

- Vulnerability class and affected component/endpoint.
- Compatibility assessment: `not assessed`, `no evidence`, `possible`, or `confirmed`.
- Confidence and severity, with a short explanation of how each was assigned.
- Exact, redacted evidence collected by the scanner and the check that produced it.
- Why the issue matters and realistic impact.
- Safe verification steps an authorized owner can repeat.
- Prioritized remediation instructions, including configuration/code examples where appropriate.
- How to verify the fix and any relevant references (OWASP/CWE/vendor documentation).
- Explicit limitations: a missing signal is not proof that a vulnerability does not exist.

Never label a vulnerability confirmed solely because a technology or parameter is present.

## Safe compatibility checks

The scanner may use bounded, non-destructive checks such as:

- **Cross-site scripting (XSS):** use a unique inert text marker and inspect whether it is reflected and context-encoded. Never inject executable JavaScript, event handlers, or browser-storage access.
- **SQL injection:** use passive response/error analysis and code/configuration evidence where available. Do not issue destructive queries, enumerate databases, extract records, or use delay-based payloads.
- **Command injection:** identify suspicious input-to-process patterns only where source/configuration evidence is available. Never execute shell commands or attempt command-output extraction.
- **Path traversal / file inclusion:** report suspicious route and parameter patterns from passive evidence; do not attempt to read operating-system files or application secrets.
- **SSRF:** inspect application configuration or source evidence where available. Never request loopback, private, link-local, cloud metadata, or other internal destinations.
- **Authentication and access control:** review observable security controls and, only with explicit test accounts and scope, perform limited owner-approved checks. Never access another user's data.
- **Security misconfiguration and exposure:** inspect response headers, TLS posture, cookie attributes, CORS behavior, public metadata, and a small allowlist of ordinary public discovery files.

No brute-force directory enumeration, credential attacks, destructive requests, persistence, denial-of-service, data extraction, or tests against third-party targets.

## Authorization and scope

- Require an authenticated user and server-side authorization for every scan.
- Bind each scan to an explicitly authorized hostname and approved scope.
- Revalidate DNS and every redirect hop; reject private, local, link-local, reserved, metadata, and BLACKGLASS-owned infrastructure.
- Enforce strict request, response-size, concurrency, and total-runtime budgets.
- Do not rely on a frontend checkbox as authorization.
- Keep the scanner disabled until outbound requests are protected by a DNS-pinning egress proxy or equivalent connection-layer enforcement. A DNS check followed by an ordinary fetch has a DNS-rebinding time-of-check/time-of-use gap.
- Keep passive-only behavior as the safe fallback whenever a check cannot be performed safely.

## User experience

Group findings by vulnerability class. For each, show:

1. What BLACKGLASS checked.
2. What it observed (and what it did not observe).
3. Whether the issue is confirmed or only suspected.
4. Why it is necessary to fix.
5. A step-by-step remediation.
6. How to verify the remediation.
7. A clear limitation note.

Do not display exploit payload libraries as executable content. Any test strings must be inert, generated per scan, redacted in reports where appropriate, and never executed by the scanner or browser.

## Implementation sequence

1. Review the copied legacy scanner and map its existing checks to this design.
2. Separate passive checks from any active request checks.
3. Remove or redesign unsafe checks and close the DNS-rebinding gap before enabling outbound scanning.
4. Add unit tests for scope validation, IP classification, redirects, budgets, and evidence classification.
5. Add integration tests using a controlled local fixture owned by the project.
6. Add clear report explanations and remediation guidance.
7. Keep staging execution disabled until security review and explicit approval.

## Non-goals

This feature is not intended to prove exploitability by compromising a target. It must not execute payloads that run code, alter or delete data, bypass authentication, extract secrets, or disrupt availability.
