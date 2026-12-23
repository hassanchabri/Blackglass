# Database migrations

The SQL files are ordered by their timestamp prefixes. They describe the database schema and access-control changes required by BLACKGLASS.

Apply them in order to a fresh development database. Do not replay them against an existing database that already records these migration versions.

Review every migration before applying it to a live project. The initial administrator role must be assigned only after the intended operator account has been verified through a controlled process.

Scheduled assessment execution is deliberately not installed. It must remain disabled until a network egress layer can pin DNS resolution to the connected address and block private, loopback and metadata destinations.

Payment-provider credentials and service-role credentials belong in server-side function configuration. Never place them in browser variables or commit them to source control.
