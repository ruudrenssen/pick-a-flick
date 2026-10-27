# Store

- `sessionStore.ts`: keeps each Session as one JSON document in Redis under its Session Code, which expires 12 hours after creation. Updates use optimistic locking (WATCH/MULTI) and retry on a clash, so two votes at once never overwrite each other. It also hands out unused 4-letter codes.
