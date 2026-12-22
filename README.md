# BLACKGLASS

BLACKGLASS is a security assessment workspace for organising authorised testing, reconnaissance, findings and reports.

The application is being developed with a modular React and TypeScript frontend. Existing Supabase services and account data are being retained while the interface is migrated and verified feature by feature.

## Development

Use Node.js 20 or newer.

```bash
npm install
```

Create a local `.env` file using `.env.example` as a reference, then provide the Supabase project URL and public publishable key. Never place a service-role key, payment secret or other server credential in a browser environment variable.

Start the development server:

```bash
npm run dev
```

Run the checks:

```bash
npm run typecheck
npm test
npm run build
```

## Responsible use

Use BLACKGLASS only for systems you own or have explicit permission to assess. Follow the agreed scope and applicable laws. A confirmation in the interface does not grant permission to test a system.

## Project status

The migration is in progress. The modern application is available through the dedicated development entry point while the existing application remains available until replacement workflows have been tested.
