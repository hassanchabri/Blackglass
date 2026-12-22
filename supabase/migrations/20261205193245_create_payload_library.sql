-- Payload Library: pure educational/reference content (vulnerability classes,
-- how they work, authorized testing methodology, detection, prevention).
-- This deliberately does NOT include a live-target execution feature — see
-- the accompanying frontend change notes. Premium content is enforced here,
-- server-side, not just hidden in the UI: the table itself has RLS enabled
-- with zero policies (same locked-table pattern already used by
-- public.webhook_events in this project), so it is reachable only through
-- the two SECURITY DEFINER functions below, which decide per-row what a
-- non-premium caller is allowed to see.

create table if not exists public.payload_library (
  id text primary key,
  category text not null,
  name text not null,
  tier text not null check (tier in ('free','premium')),
  risk text not null check (risk in ('informational','low','medium','high','critical')),
  vulnerability text not null,
  technical_explanation text not null,
  how_it_works text not null,
  authorized_testing_instructions text not null,
  expected_results text not null,
  detection_methods text not null,
  prevention text not null,
  educational_example text not null,
  created_at timestamptz not null default now()
);
alter table public.payload_library enable row level security;
-- No policies: every row is inaccessible via the REST/JS client directly.
-- All access goes through payload_library_list()/payload_library_get() below.

create or replace function public.payload_library_list()
returns table(id text, category text, name text, tier text, risk text, vulnerability text)
language sql stable security definer set search_path to 'public'
as $f$
  select id, category, name, tier, risk, vulnerability
    from public.payload_library
   order by category, name;
$f$;

create or replace function public.payload_library_get(p_id text)
returns table(
  id text, category text, name text, tier text, risk text,
  vulnerability text, technical_explanation text, detection_methods text, prevention text,
  how_it_works text, authorized_testing_instructions text, expected_results text, educational_example text,
  locked boolean
)
language plpgsql stable security definer set search_path to 'public'
as $f$
declare
  r public.payload_library%rowtype;
  unlocked boolean;
begin
  select * into r from public.payload_library where id = p_id;
  if not found then return; end if;
  unlocked := (r.tier <> 'premium') or public.user_has_plan('premium');
  return query select
    r.id, r.category, r.name, r.tier, r.risk, r.vulnerability,
    r.technical_explanation, r.detection_methods, r.prevention,
    case when unlocked then r.how_it_works else null end,
    case when unlocked then r.authorized_testing_instructions else null end,
    case when unlocked then r.expected_results else null end,
    case when unlocked then r.educational_example else null end,
    not unlocked;
end;
$f$;

revoke all on public.payload_library from anon, authenticated;
grant execute on function public.payload_library_list() to authenticated;
grant execute on function public.payload_library_get(text) to authenticated;

insert into public.payload_library (id, category, name, tier, risk, vulnerability, technical_explanation, how_it_works, authorized_testing_instructions, expected_results, detection_methods, prevention, educational_example) values
('sqli-union','sqli','Union-Based SQL Injection Probe','free','critical',
 $t$Unsanitized user input reaching a SQL query, allowing an attacker to alter the query's logic or append additional SELECT statements via UNION.$t$,
 $t$When user input is concatenated directly into a SQL statement instead of being passed as a bound parameter, an attacker can close out the intended string/numeric context and inject their own SQL. A UNION-based injection appends a second SELECT with a matching column count to pull data from another table into the original result set.$t$,
 $t$The tester first determines the number of columns the original query returns (commonly via an ORDER BY N or a UNION SELECT NULL,NULL... ladder), then replaces the NULLs one at a time with an attacker-chosen expression (e.g. table_name from information_schema.tables) to confirm which column position is reflected in the page output.$t$,
 $t$On a target you own or that is explicitly in-scope on a bug bounty program, use a proxy tool such as OWASP ZAP or Burp Suite to intercept a request containing a query parameter, and manually adjust the parameter value to test column counts and UNION structure one step at a time, documenting each response. BLACKGLASS's own scanner automates the safe, read-only version of this (a single trailing quote, checked for a database error signature) — treat any positive result there as the starting point for this manual, authorized follow-up, not as something to automate further against a live target.$t$,
 $t$A vulnerable endpoint will return attacker-chosen data (e.g. a database version string or table name) inside the normal page output, or will throw a database error revealing query structure. A properly defended endpoint returns identical output regardless of the injected value, or a generic error page.$t$,
 $t$Database error messages appearing in responses; differences in response content, timing, or HTTP status between a benign and a malicious input; static code analysis flagging string-concatenated queries; a web application firewall logging blocked injection attempts.$t$,
 $t$Use parameterized queries / prepared statements exclusively — never build SQL by string concatenation. Apply least-privilege database accounts for the application, and return generic error messages in production rather than raw database errors.$t$,
 $t$Vulnerable: query = "SELECT * FROM products WHERE id = " + userInput — Fixed: db.query("SELECT * FROM products WHERE id = $1", [userInput]) (the driver sends userInput as data, never as part of the SQL text).$t$),

('xss-reflected','xss','Reflected XSS via Unencoded Output','free','high',
 $t$User-supplied input is written back into an HTML response without encoding, letting an attacker's script run in another user's browser.$t$,
 $t$Browsers execute anything that looks like a script tag or an event handler attribute in the HTML they render. If the application reflects a query parameter straight into the page without HTML-encoding it, an attacker can craft a link that injects their own markup.$t$,
 $t$The tester submits a unique, harmless marker (e.g. a custom tag or a string like <bgtest>) in each input field or parameter, then views the page source to see whether it comes back encoded (safe, e.g. &lt;bgtest&gt;) or literal (vulnerable, the tag itself appears).$t$,
 $t$On an authorized target, submit a unique inert marker string through each parameter/form field in turn, one at a time, and inspect the raw response (not the rendered DOM, which the browser may auto-correct) for that marker reflected unescaped. BLACKGLASS's scanner does exactly this at standard/advanced scan level and reports it as a "possible" finding for you to confirm manually.$t$,
 $t$A vulnerable page reflects the test marker exactly as submitted, un-encoded, meaning a real script payload would execute. A safe page reflects it HTML-encoded or strips it entirely.$t$,
 $t$Response diffing with a unique marker string; browser developer console errors when a crafted payload partially executes; CSP violation reports if a Content-Security-Policy is in place; manual view-source inspection.$t$,
 $t$HTML-encode all user input at the point of output (not just at input), use a templating engine that encodes by default, and deploy a Content-Security-Policy restricting script sources as defense in depth.$t$,
 $t$Vulnerable: <div>Hello, ${name}</div> with name taken raw from a query string — Fixed: <div>Hello, ${escapeHtml(name)}</div>, where escapeHtml converts <, >, &, and quote characters to their HTML entities.$t$),

('csrf-no-token','csrf','State-Changing Request Without a CSRF Token','premium','medium',
 $t$A request that changes server-side state (e.g. changing an email address or making a purchase) is accepted without verifying it originated from the application's own page, letting another site trigger it on a logged-in victim's behalf.$t$,
 $t$Browsers automatically attach cookies to any request to a domain, even one triggered from a different website. If the server only checks whether the cookie is valid and not whether the request actually came from its own page, an attacker's page can silently submit a form or fetch request that performs an action as the victim.$t$,
 $t$The tester identifies a state-changing endpoint (a POST/PUT/DELETE that doesn't require re-entering a password), then builds a minimal external HTML page with an auto-submitting form pointed at that endpoint, loads it while authenticated to the target in another tab, and observes whether the action succeeds.$t$,
 $t$On an authorized target, host the proof-of-concept auto-submit form only on infrastructure you control and only visit it yourself while signed in to a test account you own — never deliver it to a third party, even within an authorized engagement, without the program's explicit sign-off on that specific technique. Record the request/response showing the action succeeded without a valid CSRF token.$t$,
 $t$A vulnerable endpoint performs the action from the external form with no token or an easily-guessable/reused token. A protected endpoint rejects the request because the CSRF token is missing, invalid, or doesn't match the session.$t$,
 $t$Reviewing whether state-changing endpoints require a per-session, unpredictable token submitted alongside the request; checking SameSite cookie attributes; automated scanners flagging forms with no hidden CSRF field.$t$,
 $t$Issue a unique, unpredictable CSRF token per session (or per form) and validate it server-side on every state-changing request; set cookies with SameSite=Lax or Strict; for APIs, prefer requiring a custom header that simple cross-site forms cannot set.$t$,
 $t$Vulnerable form: a plain POST form to /change-email with no hidden field — Fixed: adds a hidden csrf_token input bound to the session, checked server-side against the session before the change is applied.$t$),

('cmdi-shell-metachar','cmdi','OS Command Injection via Shell Metacharacters','premium','critical',
 $t$User input is passed into a system shell command (e.g. for a ping, file-conversion, or export feature) without sanitization, letting an attacker chain additional OS commands.$t$,
 $t$When an application builds a shell command string by concatenating user input and then calls something like exec(), shell metacharacters in that input (semicolons, &&, pipes, backticks) are interpreted by the shell rather than treated as plain data.$t$,
 $t$The tester finds a feature that appears to shell out to the OS (hostname lookups, file conversion utilities, image processing), then submits an otherwise-valid input with a harmless appended command (such as a chained echo of a unique string) and checks whether that string appears in the output, confirming the second command executed.$t$,
 $t$On an authorized target, use the most harmless possible proof command (printing a static unique string, never one that reads, writes, or deletes anything) and stop as soon as execution is confirmed — this finding alone, confirmed once, is sufficient for a report; there is no authorized reason to chain further commands beyond proving the vulnerability exists.$t$,
 $t$A vulnerable endpoint's response includes output from the injected command. A safe endpoint either rejects the malformed input outright or treats the entire string as a single, inert argument with no shell interpretation.$t$,
 $t$Time-based testing (does a deliberately slow, harmless command measurably delay the response); output-based testing (does injected command output appear); static analysis flagging shell-out calls built from string concatenation; WAF logs of blocked shell metacharacters.$t$,
 $t$Avoid shelling out to the OS wherever a language-native library can do the same job. When shelling out is unavoidable, use an API that passes arguments as an array (never a single concatenated string) so the shell never re-parses user input, and strictly allowlist expected input formats.$t$,
 $t$Vulnerable: exec("ping -c 1 " + host) — Fixed: execFile("ping", ["-c", "1", host]), which never invokes a shell to interpret host, so metacharacters in it are inert.$t$),

('traversal-dotdot','path','Path Traversal via ../ Sequences','free','high',
 $t$A file-serving or file-inclusion feature accepts a filename/path from user input without restricting it to an intended directory, letting an attacker read files elsewhere on the filesystem.$t$,
 $t$Filesystem APIs resolve ../ by moving up one directory, so if the application appends user input directly to a base directory path, an attacker can walk upward out of the intended folder and reach arbitrary files the server process can read.$t$,
 $t$The tester identifies a feature that takes a filename as a parameter (e.g. ?file=report.pdf), then substitutes a traversal sequence targeting a well-known, harmless file to prove reachability, without attempting to read anything sensitive.$t$,
 $t$On an authorized target, test with a traversal path to the single most harmless, well-known file available on that OS, confirm it's returned, and stop — this already proves the vulnerability without needing to enumerate sensitive files.$t$,
 $t$A vulnerable endpoint returns the contents of the target file outside the intended directory. A safe endpoint normalizes the path, rejects traversal sequences, or confines reads to an allowlisted set of filenames.$t$,
 $t$Testing with traversal sequences and variations (encoded ../, backslashes, absolute paths) and checking for file contents or distinctive errors in the response; static analysis flagging unsanitized path concatenation.$t$,
 $t$Resolve the requested path and verify it is still inside the intended base directory before opening it (canonicalize then compare prefixes); better still, map user input to an internal ID/allowlist rather than a raw filename.$t$,
 $t$Vulnerable: fs.readFile(baseDir + '/' + userFile) — Fixed: resolve the absolute path, confirm it still starts with baseDir before reading, rejecting the request otherwise.$t$),

('authn-enum','authn','Weak Login Error-Message / Username Enumeration','free','low',
 $t$The login or password-reset flow reveals, through different error messages or response timing, whether a given username/email exists in the system.$t$,
 $t$If "wrong password" and "no such user" return visibly different messages (or noticeably different response times, because a password hash is only computed when the user exists), an attacker can enumerate valid accounts before attempting credential attacks against only the confirmed-real ones.$t$,
 $t$The tester submits a login attempt with a known-valid username and a wrong password, then a clearly fake username with the same wrong password, and compares the exact wording, status code, and response time of each.$t$,
 $t$On an authorized target, use only accounts you created for testing (never real customer accounts) and compare error responses across a small number of attempts — this check needs only a handful of requests, not a scripted attempt flood.$t$,
 $t$A vulnerable system returns distinguishable responses for valid vs invalid usernames, or a measurable timing gap. A hardened system returns an identical generic message with consistent timing regardless.$t$,
 $t$Comparing response bodies, status codes, headers, and timing across valid/invalid-username attempts; checking whether password-reset flows confirm account existence.$t$,
 $t$Return one identical, generic error for any failed login or reset request; ensure the password-verification code path runs (and takes the same time) whether or not the account exists, e.g. by always hashing against a dummy value for unknown users.$t$,
 $t$Vulnerable: distinct messages for "no account" vs "wrong password" — Fixed: both branches return the same generic "invalid email or password" message with equivalent work done either way.$t$),

('bruteforce-ratelimit','bruteforce','Login Rate-Limit / Lockout Assessment','free','medium',
 $t$The login endpoint accepts an unlimited or very high number of attempts per account or IP address, making password guessing through automation practical.$t$,
 $t$Without a limit on failed attempts, an attacker (or an automated credential-stuffing tool using breached password lists) can try thousands of passwords per minute against one account with no consequence.$t$,
 $t$The tester submits a small, bounded number of deliberately wrong-password attempts against a test account they control, and observes at what point (if any) the server starts slowing responses, returning a lockout message, or requiring a CAPTCHA/second factor.$t$,
 $t$On an authorized target, test only against accounts you created for this purpose, cap the attempts to a small, pre-agreed number (e.g. 10-20), and stop immediately once either a lockout triggers or the cap is reached — never run an unbounded or automated high-volume attempt flood, and never target real user accounts. BLACKGLASS does not provide an automated attempt-firing tool for this reason; this assessment is performed manually, in small bounded steps, against infrastructure you control.$t$,
 $t$A vulnerable system accepts an unlimited run of attempts with no increasing delay, lockout, or alert. A hardened system introduces increasing delay, temporary lockout, CAPTCHA, or alerting after a small number of failures.$t$,
 $t$Monitoring failed-login counters per account/IP; alerting on abnormal attempt velocity; reviewing whether the application enforces a maximum-attempts policy server-side, not just in frontend JavaScript.$t$,
 $t$Enforce escalating delays or temporary lockout after a small number of failed attempts, rate-limit by both account and source IP, require CAPTCHA after repeated failures, and offer/require multi-factor authentication.$t$,
 $t$Vulnerable: login endpoint has no attempt counter at all — Fixed: the server tracks failed attempts per account and returns a lockout response once a threshold is reached, resetting only after success or a timeout window.$t$),

('server-exposed-diag','server','Exposed Administrative / Debug Interface','premium','medium',
 $t$A server-status page, admin panel, or debug endpoint (e.g. /server-status, /phpinfo.php, a cloud provider's metadata endpoint) is reachable without authentication from the public internet.$t$,
 $t$Many web servers and frameworks ship optional diagnostic endpoints that are safe on an internal network but expose configuration, internal IPs, environment variables, or control actions if left reachable publicly.$t$,
 $t$The tester requests a short list of well-known diagnostic paths for the server's apparent technology stack and checks for a 200 response containing diagnostic content rather than a 403/404.$t$,
 $t$On an authorized target, request the handful of well-known diagnostic paths directly (a GET request, nothing destructive) and record which return content; BLACKGLASS's own scanner already automates this safely at standard/advanced tier against a small, fixed path list.$t$,
 $t$A vulnerable server returns full diagnostic content to an unauthenticated request. A hardened server returns 403/404 for all such paths.$t$,
 $t$Scanning a known-path list and checking response codes/content; reviewing server configuration for exposed diagnostic modules; monitoring access logs for repeated requests to diagnostic paths from unfamiliar sources.$t$,
 $t$Disable or remove diagnostic/debug endpoints in production, restrict them to an internal network or VPN, and require authentication for anything that reveals configuration or environment details.$t$,
 $t$Vulnerable: Apache's mod_status enabled with ExtendedStatus On and no access restriction on /server-status — Fixed: the location is restricted to an internal IP range or the module is disabled entirely.$t$),

('api-bola','api','Broken Object-Level Authorization (BOLA/IDOR) on an API Endpoint','premium','high',
 $t$An API endpoint returns or modifies a resource identified by an ID in the request, without checking that the authenticated caller actually owns or is permitted to access that specific resource.$t$,
 $t$APIs are especially prone to this because the authorization check is easy to forget on endpoints that only validate that the caller is authenticated, not that the caller owns the specific object requested — a gap less visible than in a web UI where you'd only ever be shown your own data.$t$,
 $t$The tester authenticates as one test account, notes the ID of a resource it owns (e.g. /api/orders/1001), then requests a neighboring ID (/api/orders/1002) belonging to a second test account, and checks whether the response returns that second account's data instead of an authorization error.$t$,
 $t$On an authorized target, test only with IDs belonging to test accounts you created for this purpose, never a real customer's ID even if you can guess or observe it — a single confirmed cross-account access with test data is sufficient evidence; there is no authorized reason to enumerate further.$t$,
 $t$A vulnerable endpoint returns or modifies the second account's data despite the first account's token being used. A protected endpoint returns an authorization error because it checks resource ownership, not just whether a valid token was presented.$t$,
 $t$Systematic authorization testing with two test accounts and adjacent/guessable resource IDs; API specification review for endpoints missing an explicit ownership check; logging and alerting on cross-account access patterns.$t$,
 $t$On every object-returning endpoint, check that the authenticated caller is authorized for that specific object before returning or modifying it; prefer non-guessable resource identifiers (UUIDs) over sequential IDs as defense in depth, though this is not a substitute for the authorization check itself.$t$,
 $t$Vulnerable: a query selecting an order only by its id from the URL — Fixed: the same query also requires the order's owning user_id to match the authenticated caller's own ID from their session/token, never from client input.$t$),

('upload-rce','upload','Unrestricted File Upload Leading to Remote Code Execution','premium','critical',
 $t$A file-upload feature accepts files of any type/extension and stores them in a location the web server will execute, letting an attacker upload and then run a server-side script.$t$,
 $t$If an application only checks a file's declared MIME type or extension (both attacker-controlled) rather than its actual content, and stores uploads inside a web-servable directory, an uploaded script file can be requested directly and executed by the server.$t$,
 $t$The tester uploads a harmless file whose extension matches a server-side scripting language the stack is known to run, containing only an inert, easily identifiable marker, then requests the uploaded file's URL directly to see whether the server executes it as a script rather than serving it as a static file.$t$,
 $t$On an authorized target, use only an inert proof file (one that, if executed, would do nothing beyond printing a harmless, unique marker string) and delete it immediately after confirming the result; never upload a functional backdoor or persistence mechanism, even on a fully authorized engagement.$t$,
 $t$A vulnerable server executes the uploaded file and returns the marker in the response. A hardened server either rejects the upload based on content inspection, strips executable extensions, or serves all uploads from a location where scripts are never executed, only downloaded.$t$,
 $t$Testing with extension/MIME-type mismatches and verifying server-side content validation; checking whether the upload directory is configured to execute scripts; monitoring for newly created files in upload directories being requested and returning non-static-file behavior.$t$,
 $t$Validate file content (not just extension/MIME type) against an allowlist of expected formats, store uploads outside the web root or in object storage, rename uploaded files to remove attacker-chosen extensions, and serve them back only through a handler that sets a safe Content-Type and Content-Disposition.$t$,
 $t$Vulnerable: uploads saved as-is into a public, script-executing directory — Fixed: uploads saved into non-executable storage under a generated filename, served back only via a download handler that never lets the underlying file run as code.$t$),

('misconfig-defaultcreds','misconfig','Default Credentials / Unremoved Default Accounts','free','high',
 $t$A server, admin panel, database, or management interface is left with its default installation username/password, which is publicly documented by the vendor.$t$,
 $t$Many platforms ship with a known default account intended to be changed during setup; when that step is skipped, anyone who knows the product's documentation can log in.$t$,
 $t$The tester identifies the software/platform in use (from banners, error pages, or default paths) and tries that vendor's publicly documented default credentials against the login form, exactly once, stopping immediately on success or failure.$t$,
 $t$On an authorized target, attempt only the vendor's own published default credentials, a single time, and report the result rather than exploring further once access (if any) is confirmed.$t$,
 $t$A vulnerable system logs the tester in with the vendor-default credentials. A hardened system has had the default account's password changed or the account disabled during setup.$t$,
 $t$Checking deployment/configuration-management records to confirm default credentials were rotated as part of provisioning; periodic authenticated configuration audits; vendor-published default-credential lists cross-referenced against production systems.$t$,
 $t$Force a credential change (or account disablement) as a mandatory step of first-time setup, never ship a product that remains usable with an undocumented-to-change default account, and include default-credential checks in deployment automation.$t$,
 $t$Vulnerable: a dashboard shipped with a default admin account and no forced first-login password change — Fixed: first login requires setting a new password before any other action is available, and the default account is disabled if that step is skipped within a time window.$t$),

('inputval-serverside','inputval','Missing Server-Side Input Validation','free','medium',
 $t$The application relies on client-side (JavaScript) validation only, with no equivalent check performed again on the server, letting an attacker bypass the restriction entirely by calling the API directly.$t$,
 $t$Client-side validation is a convenience for honest users, not a security control — it runs in a browser the attacker fully controls and can be skipped, edited, or bypassed by sending the request directly.$t$,
 $t$The tester fills a form normally to see what client-side rules apply, then replays the same request through a proxy tool with those rules deliberately violated, and checks whether the server still accepts it.$t$,
 $t$On an authorized target, use a proxy tool (OWASP ZAP, Burp Suite) to intercept and resend the request with invalid values for each field one at a time, confirming whether the server applies its own check independent of the client.$t$,
 $t$A vulnerable endpoint accepts and processes the invalid data. A hardened endpoint re-validates every field server-side and rejects the malformed request regardless of what the client sent.$t$,
 $t$Replaying requests with the client-side checks bypassed and inspecting whether server-side validation errors occur; static review of server code confirming each client-validated field has an equivalent server check; fuzzing input fields directly against the API.$t$,
 $t$Treat all client-side validation as a UX nicety only — implement the same (or stricter) checks again on the server for every field, on every endpoint, with no exceptions for "trusted" internal callers.$t$,
 $t$Vulnerable: quantity bound only by an HTML number input's min attribute with no server check — Fixed: the server independently validates the quantity range before processing the order, regardless of what the client sent.$t$),

('session-fixation','session','Session Fixation / Non-Rotating Session Identifier','premium','medium',
 $t$The application reuses the same session identifier across the pre-login and post-login state, letting an attacker who can set a victim's session ID before login hijack the now-authenticated session afterward.$t$,
 $t$If a session cookie is issued the moment a visitor arrives, before they log in, and that exact same session ID remains valid after they authenticate, an attacker who can plant a known session ID in the victim's browser gains that authenticated session once the victim logs in.$t$,
 $t$The tester records the session cookie value issued on first visit, completes a login, and checks whether the cookie value is still identical afterward — if so, the session ID was never rotated at the trust-boundary change.$t$,
 $t$On an authorized target, test with your own account only: note the pre-login session cookie, log in, and compare the post-login cookie value. No interaction with another person's session is needed or authorized to confirm this finding.$t$,
 $t$A vulnerable application keeps the exact same session identifier before and after login. A hardened application issues a brand-new session identifier at the moment of successful authentication, invalidating the old one.$t$,
 $t$Comparing session cookie values across the login transition; reviewing session-management library configuration for "regenerate on login" settings; checking whether session IDs can be supplied via URL parameters.$t$,
 $t$Regenerate the session identifier immediately on every privilege change, most importantly on successful login, invalidate the old session ID server-side at that point, and never accept a session identifier from a URL parameter.$t$,
 $t$Vulnerable: the existing session object is reused and simply marked as authenticated — Fixed: the session is regenerated with a brand-new identifier at the moment of login, and the old session ID is discarded.$t$),

('infodisc-stacktrace','infodisc','Verbose Error Messages Leaking Stack Traces','free','low',
 $t$An unhandled application error returns a full stack trace, file path, database query, or framework version to the client instead of a generic error page.$t$,
 $t$Default development-mode error handlers are designed to be maximally helpful to a developer debugging locally — showing exact file paths, line numbers, and sometimes the failed query — which is the wrong behavior once the same code runs in production facing untrusted users.$t$,
 $t$The tester submits a request likely to trigger an unhandled exception (a malformed parameter, an unexpected type, a very long value) and inspects the response for stack-trace-shaped content, internal file paths, or framework/library version strings.$t$,
 $t$On an authorized target, trigger the error with the simplest input that reliably causes it, capture the response once, and stop — there is no need to enumerate every possible error-triggering input once the information-disclosure pattern is confirmed.$t$,
 $t$A vulnerable application returns a detailed stack trace or internal error detail to the end user. A hardened application catches the exception and returns a generic error message and reference ID, logging the full detail only server-side.$t$,
 $t$Submitting malformed/unexpected input across forms and API calls and inspecting error responses; reviewing whether the framework's debug/development mode is disabled in the production configuration; log review for error responses containing internal paths or queries.$t$,
 $t$Disable framework debug/verbose-error modes in production, use a global error handler that logs full detail internally (with a correlation ID) but returns only a generic message externally, and review error-page configuration as part of the production deployment checklist.$t$,
 $t$Vulnerable: an app running outside production mode, exposing the raw error stack directly in the response — Fixed: a centralized error handler logs the stack server-side and responds with a generic message and a correlation ID.$t$)
on conflict (id) do update set
  category = excluded.category, name = excluded.name, tier = excluded.tier, risk = excluded.risk,
  vulnerability = excluded.vulnerability, technical_explanation = excluded.technical_explanation,
  how_it_works = excluded.how_it_works, authorized_testing_instructions = excluded.authorized_testing_instructions,
  expected_results = excluded.expected_results, detection_methods = excluded.detection_methods,
  prevention = excluded.prevention, educational_example = excluded.educational_example;
