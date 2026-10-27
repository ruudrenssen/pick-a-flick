# Session tokens

- `tokens.ts`: saves each Member token in `localStorage` under its Session Code, so a refresh or a reopened tab rejoins the same Session. Storage errors (private mode, blocked storage) are ignored.
