# BLACKGLASS

BLACKGLASS is a web-based workspace for authorized website security assessments. It brings account access, assessment tools and reporting into one place, with a separate administration area.

## What the application includes

- **Public website and account access** — product information, account registration and sign-in flows.
- **Security workspace** — a dashboard for working with website assessments and viewing assessment results.
- **Website scanning** — assessment requests for targets the operator owns or has permission to test. The interface asks the operator to confirm authorization before running a scan.
- **Reconnaissance and scheduled assessments** — tools for gathering permitted public information and arranging repeat checks.
- **Reports and findings** — assessment records and evidence intended to help review and document security issues.
- **Administration area** — a separate interface for authorised administrators to manage application records and users.

The available actions depend on the connected Supabase Edge Functions, database policies and the permissions assigned to the signed-in account.

## Project layout

```text
Blackglass/
├── index.html
├── lab.html
├── admin.html
├── assets/
│   ├── css/
│   │   ├── index.css
│   │   ├── lab.css
│   │   └── admin.css
│   └── js/
│       ├── index.js
│       ├── index-2.js
│       ├── lab.js
│       ├── lab-2.js
│       ├── lab-3.js
│       └── admin.js
└── README.md
```

### Main files

| File | Purpose |
|---|---|
| `index.html` | Public landing and account page |
| `lab.html` | Main BLACKGLASS workspace |
| `admin.html` | Administration interface |
| `assets/css/index.css` | Landing page styles |
| `assets/css/lab.css` | Workspace styles |
| `assets/css/admin.css` | Admin styles |
| `assets/js/index-2.js` | Landing page and account behaviour |
| `assets/js/lab-3.js` | Main workspace behaviour |
| `assets/js/admin.js` | Admin interface behaviour |

The small page-level JavaScript files handle setup and diagnostics. The larger application scripts are kept separate from the HTML and can be split into feature modules as the project grows.

## Design

The interface uses a dark, low-glare palette with a light theme option. Its main colours are charcoal backgrounds, muted grey text and teal accents, with distinct status colours for successful, warning and failed states. The visual system uses Fraunces for display headings, Archivo for interface text and IBM Plex Mono for technical details.

Styles are maintained in the page-specific files under `assets/css/`. Keep new components consistent with the existing spacing, typography, borders, buttons and theme variables rather than introducing a separate visual style.

## Technology

- HTML, CSS and browser-side JavaScript
- Supabase for authentication, application data and Edge Functions
- Supabase JavaScript client loaded from jsDelivr
- Cloudflare Pages for static-site hosting

There is no frontend build step at present. The HTML pages load their stylesheets and scripts directly.

## Running locally

1. Clone this repository.
2. Open the project folder in Visual Studio Code.
3. Start a local web server, for example with the Live Server extension.
4. Open the local address provided by the server.

A local server is recommended instead of opening the HTML files directly with a `file://` URL. Authentication, database access and scanning features also require the configured Supabase project and its deployed functions.

## Deployment on Cloudflare Pages

Use these settings when creating the Pages project:

- **Production branch:** `main`
- **Framework preset:** None
- **Build command:** leave empty
- **Build output directory:** `/` (the repository root)

After deployment, check the landing page, sign-in flow, workspace navigation and admin access. Test assessment features only with a target for which you have explicit permission.

## Configuration and security

The browser application uses the Supabase project's public anon key. A public anon key is not an administrative secret; access must be controlled by Supabase Row Level Security policies and server-side checks in Edge Functions.

- Never put a Supabase service-role key, database password or other private credential in browser JavaScript or this repository.
- Keep authorization checks on the server. A checkbox in the interface is a user confirmation, not a security boundary.
- Restrict administrative operations to authorised accounts.
- Configure allowed application origins and authentication redirect URLs for the deployed domain.
- Keep account and admin navigation on the same deployment by using the relative page paths in the application configuration.
- Add an official support email and registered business address only when those details are confirmed.
- Review database policies and Edge Function permissions before making the service public.

## Responsible use

Only assess websites and systems that you own or have clear written permission to test. Follow the scope and rules agreed with the system owner. Do not use the application to disrupt services, access other people's accounts or collect data without permission.

## Development

Keep page structure in the HTML files, presentation in `assets/css/` and browser behaviour in `assets/js/`. When changing a shared flow, check all pages that depend on it.

Before publishing a change, test:

- Landing page and theme switching
- Registration, sign-in and sign-out
- Workspace navigation and page loading
- Assessment submission and result handling
- Report access
- Admin permissions and actions
- Desktop and mobile layouts

The original pages are intentionally kept separate so that the public site, assessment workspace and admin interface can be maintained independently.
