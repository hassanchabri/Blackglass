# BLACKGLASS

BLACKGLASS is a security operations workspace for authorised website assessments, passive reconnaissance, vulnerability findings, technical reporting and responsible disclosure.

The application is built with React and TypeScript. Its interface is organised around clear workflows, account-level access controls and evidence-backed security records.

## Product areas

- **Workspace overview** — account activity, assessment history and plan information.
- **Assessments** — authorised assessment records and findings.
- **Reconnaissance** — passive DNS, registration and certificate-transparency lookups.
- **Reports** — review findings, evidence, severity and remediation status.
- **Knowledge library** — educational vulnerability references, detection guidance and prevention.
- **Bug bounty programmes** — programme details and explicit in-scope / out-of-scope assets.
- **Team management** — invitations and shared workspace access.
- **Billing and account** — subscriptions, credit packs, payment history, profile and session controls.
- **Administration** — restricted account-management operations.

## Development

Requirements: Node.js 24 or newer.

Install dependencies:

\`\`\`bash
npm ci
\`\`\`

Create a local .env file from .env.example and provide the public Supabase URL and publishable key. Keep server credentials, payment-provider secrets and service-role keys out of browser code and source control.

Start the application:

\`\`\`bash
npm run dev
\`\`\`

Validate changes before submitting them:

\`\`\`bash
npm run typecheck
npm test
npm run build
\`\`\`

## Security

BLACKGLASS must only be used against systems the operator owns or has explicit permission to assess. Follow the written scope, rules of engagement and applicable law. A checkbox or statement in the interface is not proof of authorisation.

Browser-side checks are not security boundaries. Access control, account ownership, payment verification and privileged operations must be enforced by the backend and database policies.

Live scanning and scheduled scan execution are intentionally disabled in this migration until a network egress layer can pin DNS resolution to the connected address and enforce private-address protections. Do not re-enable those operations by simply restoring the previous fetch-based scanner.

## Release discipline

Keep credentials outside the repository. Review database migrations and backend changes before applying them to a live project. Run the automated checks and verify authentication, billing, access controls and account isolation in a staging environment before release.
