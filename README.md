# BLACKGLASS

BLACKGLASS is a browser-based security assessment application. It contains a public-facing website, the main assessment workspace, and an administration interface.

## Project structure

```text
Blackglass/
├── index.html              # Public landing page and account entry
├── lab.html                # Main application workspace
├── admin.html              # Administration interface
├── assets/
│   ├── css/
│   │   ├── index.css        # Landing page styles
│   │   ├── lab.css          # Workspace styles
│   │   └── admin.css        # Admin styles
│   └── js/
│       ├── index.js         # Landing page theme initialization
│       ├── index-2.js       # Landing page application logic
│       ├── lab.js           # Workspace theme initialization
│       ├── lab-2.js         # Preview diagnostics
│       ├── lab-3.js         # Workspace application logic
│       └── admin.js         # Admin application logic
└── README.md
```

## Run locally

This is a static HTML/CSS/JavaScript project. Open `index.html` in a local web server (for example, VS Code Live Server) rather than relying on file:// URLs. The application uses Supabase services, so the configured project and its Edge Functions must be available.

## Deployment

For Cloudflare Pages, use:
- Framework preset: None
- Build command: leave blank
- Build output directory: `/` (repository root)

## Development notes

- Keep page markup in the HTML files.
- Put presentation rules in `assets/css/`.
- Put browser-side behavior in `assets/js/`.
- Do not commit Supabase service-role keys or other private credentials. The browser may use only the project's public anon/publishable key; enforce authorization and access control in Supabase policies and Edge Functions.
- Test login, navigation, scans, and administration after any refactor before replacing the live deployment.

## Security scope

Use assessment features only against systems for which you have explicit authorization.