# Web tests

Vitest with jsdom, run with `npm test` from `web/`.

- `flows.test.tsx`: whole screens through the router, as a Member clicks through them (create, join, lobby, vote, match, leave, out of movies, not found).
- `components.test.tsx`: components on their own, for states the flows don't reach (star rating, services, the out-of-movies screen, lobby, movie card).
- `client.test.ts`: the API client and how it turns errors into an `ApiError`.
- `tokens.test.ts`: member tokens kept on this device, also when storage is blocked.
- `i18n.test.ts`: label lookup, fallback, and that every locale has every English key.
- `logoColours.test.ts`: picking theme colours from a logo.
- `flagEmoji.test.ts`: country codes to flag emoji, and bad codes to nothing.
- `fakeApi.ts`: stubs `fetch` with a small router, fakes `EventSource`, and holds the test movies and Sessions. `setup.ts` wires it in and fills gaps in jsdom.

The browser end-to-end tests, which run the built app against the real API, are in [`../../e2e/`](../../e2e/).
