# API scripts

One-off tools run with `tsx`, not part of the server.

- `export-openapi.ts` (`npm run openapi`): builds the app without Redis or TMDB and writes its OpenAPI document to `api/openapi.json`. Every client is generated from that file, starting with `web/src/api/schema.d.ts`. CI fails when the committed file is stale.
