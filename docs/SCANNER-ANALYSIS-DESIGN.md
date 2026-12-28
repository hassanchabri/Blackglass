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


## Mobile-first consent link lab (Storm-Breaker-inspired)

### Product goal

Provide a simple BLACKGLASS web-panel feature that lets an authenticated user create a shareable assessment/demo link directly from a phone. The user should not need Kali, Termux, a laptop, a command line, or manual hosting setup. BLACKGLASS hosts the landing page and manages link lifecycle.

This is a consent-based security-awareness and browser-capability demonstration, not a covert tracking or data-capture service.

### Safe user flow

1. User opens **Link Lab** from the BLACKGLASS dashboard on mobile.
2. User selects a clearly described demo template (for example: device/browser information, permission-awareness demo, or safe website-clone training simulation).
3. BLACKGLASS creates a cryptographically random, unguessable link with an expiry, optional one-time use, and a visible purpose label.
4. User copies or shares the link using the phone's native share sheet.
5. The recipient sees a branded page explaining what the demo does and what information may be shared.
6. The recipient actively chooses whether to continue and separately grants browser permissions when needed.
7. The owner sees only the information the recipient knowingly approved, with timestamps and a clear consent record.
8. The link can be paused, revoked, or allowed to expire from the mobile dashboard.

### Allowed demo capabilities

- **Device/browser summary:** collect only low-sensitivity browser and device properties needed for the demonstration, disclose them before submission, and avoid persistent fingerprinting.
- **Location permission demo:** request the browser's standard location permission only after a clear explanation and an explicit recipient action. Do not bypass permission prompts or infer precise location from IP.
- **Camera/microphone permission demo:** show the browser's native permission prompt only after explicit action. Prefer an on-device preview; do not record, store, stream, or upload media by default. Any future recording feature would require a separate, unmistakable consent step, visible recording state, short retention, and a delete control.
- **Website-clone awareness simulation:** use a clearly labeled training page with dummy fields. Never collect real passwords, OTPs, recovery codes, cookies, or session tokens. Do not proxy or impersonate real login services.
- **Link analytics:** aggregate counts such as link opened/expired/revoked; avoid hidden tracking pixels and unnecessary personal data.

### Explicit exclusions

Do not implement covert camera or microphone access, silent location tracking, credential harvesting, OTP capture, session-cookie/token theft, browser exploitation, MITM interception, stealth persistence, or deceptive login cloning. Do not disguise permission prompts or misrepresent what the recipient is sharing.

### Security and privacy requirements

- Require authentication and server-side ownership checks for link creation, viewing, revocation, and results.
- Generate tokens with a cryptographically secure random source; store only a hash of each token.
- Make links expire by default, support immediate revocation, and optionally enforce one-time use.
- Apply per-user and per-IP rate limits, request-size limits, abuse reporting, and audit events.
- Never put service-role keys, internal IDs, or secrets in generated URLs.
- Use HTTPS only and strict origin/security headers.
- Minimize collected fields, redact logs, set short retention, and provide deletion controls.
- Do not expose results to anyone except the authenticated link owner.
- Treat browser permission as separate from consent to send data to the owner; clearly explain the exact data transfer before submission.
- Provide a clear recipient notice, privacy summary, and exit option.

### Mobile-first interface requirements

- One primary **Create link** action.
- Simple template cards with plain-language descriptions.
- Defaults that are safe: short expiry, one-time use where practical, no media recording, and no precise location unless explicitly selected.
- A large **Copy link** action and native share action.
- A list of active, expired, and revoked links with status and a one-tap revoke control.
- Responsive layout suitable for a phone screen; no terminal or command-line steps.

### Delivery sequence

1. Build the mobile-first UI and link lifecycle using mock data.
2. Implement secure token creation, storage, ownership, expiry, revocation, and rate limiting on staging.
3. Add the recipient consent page and privacy notice.
4. Add the device/browser summary demo.
5. Add optional browser-permission demonstrations with explicit recipient actions.
6. Add the dummy-credential training simulation without collecting submitted secrets.
7. Test access control, token entropy, expiry, revocation, abuse limits, and data deletion.
8. Keep production disabled until staging security review and explicit approval.


## Persistent user inputs and Word reports

### User-entered information

- Save the authenticated BLACKGLASS user's explicitly submitted project settings, scan configuration, target scope, labels, notes, and report preferences to their account.
- Save recipient-provided demo responses only when the recipient is clearly told what will be saved, explicitly submits the form, and the data is necessary for the selected demonstration.
- Do not record keystrokes, capture unsent drafts, monitor clipboard contents, or silently collect text typed into unrelated fields or websites.
- Never collect or store real passwords, OTPs, recovery codes, API keys, session cookies, authentication tokens, payment-card details, or other secrets in Link Lab. Credential-awareness simulations must use dummy fields and discard their values without transmitting or storing them.
- Keep records tenant-isolated with server-side ownership checks and row-level security. Provide view, edit where appropriate, export, retention, and delete controls.
- Minimize retention of recipient data; use short default retention and show the retention period before submission.

### Word report generation

- Provide a **Download Word report (.docx)** action directly in the scan results and Link Lab history.
- Generate a real Office Open XML DOCX file, not an HTML file renamed to .docx.
- Save a report record and its generated document in private storage, linked to the owning user and relevant scan/link record.
- Use short-lived signed download URLs after checking the authenticated user's ownership. Never make reports publicly readable.
- Include target/scope, assessment time, selected profile, methodology, checks performed, findings, evidence (redacted), confidence, severity, impact, remediation steps, verification guidance, limitations, and an executive summary.
- Include a clear note when a check was not performed or a result is inconclusive; never convert missing evidence into a clean bill of health.
- Keep secrets and sensitive personal data out of report content. Redact tokens, credentials, authorization headers, and unnecessary personal information.
- Allow the user to regenerate a report after edits and preserve a timestamp/version history.
- Ensure mobile users can generate and download the DOCX directly without needing a laptop or external document editor.

### Report privacy and access

- RLS must restrict report metadata and saved inputs to their owner/team according to the app's existing membership model.
- Storage buckets must be private; signed links must expire quickly.
- Apply export rate limits, file-size limits, and audit logging.
- Deletion of a scan/link record must follow the documented retention policy for its report and associated data.


### Expanded microphone and location capabilities (approved product scope)

The Link Lab must include dedicated **Microphone** and **Location** demo modes; these are first-class features, not omitted features.

- **Microphone permission and test:** the recipient can explicitly start a browser microphone test, see a live level meter, and stop it at any time. Audio stays on-device by default and is not uploaded.
- **Optional microphone recording:** if enabled in a future implementation, show a separate pre-recording explanation of whether audio will be uploaded, who can access it, and the retention period. Require a separate affirmative action immediately before recording, a persistent visible recording indicator, an obvious stop control, playback/review before submission, and a delete control. No background or hidden recording, automatic streaming, or recording before consent.
- **Location permission:** after a plain-language explanation, the recipient can choose a one-time browser geolocation request. Show the accuracy radius and timestamp and let the recipient decide whether to submit the result to the link owner.
- **Optional live location sharing:** provide a separate, opt-in session with a visible ongoing-sharing indicator, clear duration, and a prominent **Stop sharing** control. Stop automatically at the selected expiry, when the page/session ends where feasible, or when the recipient revokes permission. Do not continue collection in the background or attempt to bypass browser/OS permission controls.
- **Separate consent scopes:** permission to use a microphone or read location is not by itself consent to transmit or save that data. Explain the exact recipient-visible and owner-visible data, destination, retention, and deletion method before submission.
- **Owner dashboard:** show only recipient-submitted, consented results; identify whether a result is a one-time sample or an explicitly started live-sharing session. Never imply a device is currently sharing when it is not.
- **Defaults:** microphone recording/upload and live location sharing remain off. The recipient must deliberately enable them for each link/session; link creators cannot silently pre-authorize the recipient's device.
- **Testing:** verify permission denial, revocation, stop controls, expiry, page closure, no-data-upload defaults, access isolation, and deletion. If the browser does not support a capability, explain that clearly rather than using a hidden workaround.


## Full Link Lab feature coverage (Storm-Breaker-inspired, safe implementation)

This section expands the product scope so Link Lab is a complete mobile-first security-awareness and browser-permission testing suite. The aim is broad feature coverage without covert surveillance, credential theft, unauthorized access, or browser exploitation.

### Link creation and lifecycle
- Generate unguessable HTTPS links from the phone without a laptop, terminal, Kali, Termux, or manual hosting.
- Create named projects and reusable, clearly labeled templates.
- Configure expiry, one-time use, maximum visits, pause/resume, and immediate revocation.
- Copy/share through the native mobile share sheet; show QR code for in-person demonstrations.
- Provide link preview, owner notes, creation time, status, and audit history.
- Offer custom branded landing pages without impersonating third-party services or hiding the purpose of the page.

### Recipient browser and device information
- With clear notice and affirmative submission, show a limited browser/device summary: browser family/version where available, operating-system family where available, screen dimensions, language, and timezone.
- Display the public IP address only if necessary and disclosed; explain that IP-derived location is approximate and do not present it as GPS.
- Do not build persistent cross-site fingerprints, collect device identifiers unnecessarily, or attempt to identify a person from browser metadata.

### Location tools
- One-time browser geolocation request after a clear explanation and recipient action.
- Show coordinates, accuracy radius, and capture timestamp before the recipient chooses whether to submit.
- Optional live location-sharing session, separately enabled by the recipient, with a persistent visible indicator, clear duration, and prominent stop/revoke control.
- Automatic session expiry; no background collection, hidden tracking, permission bypass, or IP-to-GPS deception.

### Camera and microphone tools
- Camera permission demo with a local on-device preview and visible camera-active state.
- Microphone permission demo with a local audio-level meter and visible microphone-active state.
- Local-only preview/test by default; no media is uploaded or recorded by default.
- If a future explicit recording/upload mode is enabled, require a separate consent action, clear purpose and recipient disclosure, persistent recording indicator, stop control, review-before-submit, retention limit, and delete control.
- Never enable camera/microphone remotely, secretly, or before the recipient's browser/OS permission and clear action.

### Network and connection awareness
- Explain the public IP and network metadata the recipient chooses to share, with clear limitations.
- Show HTTPS/TLS status and safe connection diagnostics for the BLACKGLASS-hosted demo page.
- Do not scan the recipient's local network, enumerate nearby devices, probe router/admin interfaces, or access private network services.

### Security-awareness landing pages and simulations
- Templates for generic login-awareness, QR-code awareness, suspicious-link education, and permission-awareness exercises.
- Clearly identify the exercise as a training simulation before any submission.
- Use dummy-only fields; do not transmit or store passwords, OTPs, recovery codes, payment details, cookies, or session tokens.
- Give immediate educational feedback explaining warning signs and safer behavior.
- Allow organizations to run approved exercises with participant notice, defined scope, and aggregate outcomes.

### Owner dashboard and analytics
- Dashboard for active, expired, paused, and revoked links.
- Show aggregate opens, completed consent flows, permission accepted/denied, and submitted demo results.
- Distinguish a page visit from an actual consented submission; do not imply that opening a link grants permissions.
- Show timestamps and consent scope for each submitted result.
- Export selected results to a real DOCX report and CSV where appropriate.
- Provide retention settings, deletion controls, and an audit log.

### Administration and safeguards
- Authenticated owner-only link and result management with server-side authorization and tenant isolation.
- Cryptographically random tokens; store token hashes rather than raw tokens.
- Short default expiry, one-time-use option, rate limits, abuse reporting, and immediate revocation.
- Private storage, short-lived signed downloads, minimal data collection, and redacted logs.
- Recipient-facing privacy notice, separate consent for permission use and data transfer, clear exit option, and withdrawal controls.
- No hidden tracking pixels, covert collection, phishing credential capture, OTP interception, cookie/session theft, MITM interception, browser exploits, persistence, malware delivery, stealth execution, or denial-of-service.
- Provide safe substitutes and explanatory education for excluded capabilities rather than implementing the harmful mechanism.

### Mobile-first usability
- Entire owner workflow must work on Android/iOS browsers: create, configure, copy/share, monitor, revoke, view results, and export reports.
- No command-line or laptop-only setup.
- Use accessible large controls, clear status labels, and low-bandwidth responsive pages.
- Provide a test mode with synthetic data so users can explore every dashboard feature without sending links to real recipients.

### Implementation and acceptance sequence
1. UX prototype with synthetic data for all modules.
2. Secure link lifecycle, token hashing, expiry, revocation, rate limiting, and ownership/RLS.
3. Recipient disclosure, consent records, and privacy controls.
4. Device/browser summary and aggregate link analytics.
5. One-time location demo and opt-in live-sharing session with visible stop/expiry.
6. Local-only camera and microphone demos; recording/upload remains disabled unless separately designed and reviewed.
7. Training simulations using dummy inputs only.
8. DOCX/CSV exports, private report history, deletion and retention.
9. Automated tests for authorization, consent scope, token security, expiry, revocation, permission denial/revocation, stop controls, data minimization, and report privacy.
10. Security review and explicit approval before any staging deployment; production remains untouched unless separately authorized.
