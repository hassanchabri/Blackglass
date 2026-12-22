# Database migrations

The SQL files in this directory are ordered by their timestamp prefixes and represent the schema changes applied to the BLACKGLASS database.

Apply migrations in order to a fresh development database. Do not replay them against an existing production database that already has these versions recorded.

The initial administrator assignment is intentionally not included as an email address in the migration history. Grant administrator access only after verifying the intended account through a controlled operator process.

The scheduled-scan migration generates its shared runner secret inside the private database schema. The cron job reads that value at execution time; the secret is not stored in source control.

Payment-provider credentials and server-side service credentials belong in the function environment, never in frontend variables or committed files.
