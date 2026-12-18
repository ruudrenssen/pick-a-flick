# Session storage on this device

- `tokens.ts`: saves each Member token in `localStorage` under its Session Code, so a refresh or a reopened tab rejoins the same Session. Storage errors (private mode, blocked storage) are ignored.
- `remembered.ts`: remembers the movies this device's user Declined or Matched, for 6 months, and gives them to Create and Join as `excluded` so later Sessions leave them out. Broken or blocked storage reads as empty.
