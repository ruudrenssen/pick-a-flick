# Domain

The rules of a Session as plain functions, with no Redis, HTTP or TMDB. Vocabulary follows [CONTEXT.md](../../../CONTEXT.md).

- `session.ts`: the `SessionState` and every rule on it: creating a Session, Members joining and leaving (the Host passes to the longest-present Member), starting, each Member's turn, Approve and Decline, loading the next batch of the Movie Pool, the Match and the Closest Result. Each function changes the state it's given and returns the events it caused.
- `errors.ts`: `DomainError`, whose code (`not_found`, `conflict`, …) the HTTP layer turns into a status.

Most tests live in `api/test/session.test.ts`.
