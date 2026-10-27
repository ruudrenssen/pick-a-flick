# Web tests

Vitest with jsdom, run with `npm test` from `web/`.

- `flows.test.tsx`: whole screens through the router, as a Member clicks through them (create, join, vote, match, leave).
- `client.test.ts`: the API client.
- `i18n.test.ts`: label lookup, fallback, and that every locale has every English key.
- `logoColours.test.ts`: picking theme colours from a logo.
- `fakeApi.ts`: stubs `fetch` with a small router and fakes `EventSource`. `setup.ts` wires it in and fills gaps in jsdom.
