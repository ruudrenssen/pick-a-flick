# Session

One open session, the Swift counterpart of `web/src/Session.tsx`.

- `SessionModel.swift`: holds the session, the current turn, a busy flag and the last error. Every action runs through one function that ignores a second tap while busy, sends a lost token (401) back to Join and an ended session (404) back Home, and shows other errors as a Notice. `follow()` refreshes on every stream event. `leaveText` picks the leave dialog text, as the web does.
- `TokenStore.swift`: the member token per session code, in the Keychain, so reopening the app rejoins. `MemoryTokenStore` is for tests.
