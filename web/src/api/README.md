# API client

How the web app talks to the API.

- `schema.d.ts`: types for every endpoint, generated from `api/openapi.json` with `npm run generate:api`. Never edit it by hand; CI fails when it's stale.
- `client.ts`: an `openapi-fetch` client on those types. It sends the Member token, turns error responses into `ApiError`, gives the event stream URL, and points TMDB logos at the API's logo proxy (`readableLogoUrl`) so their colours can be read. It also re-exports the types screens use (`Movie`, `SessionView`, `Turn`, …).
