# API

How the app talks to the API.

- `openapi.json`: a symlink to [api/openapi.json](../../../api/openapi.json). With `openapi-generator-config.yaml`, Apple's swift-openapi-generator turns it into a Swift client at build time (the first build asks Xcode to trust the plugin).
- `APIClient.swift`: `SessionAPI`, every call the app makes, and `APIClient`, which makes them through the generated client. Payloads are converted into the app's own models, so views never use generated type names.
- `Models.swift`: those models (`Movie`, `SessionView`, `Turn`, …), field for field as the API sends them.
- `APIError.swift`: the errors screens tell apart (not found, conflict, lost token, timeout), and the middlewares that add the member token and turn error statuses into `APIError`.
- `SSEParser.swift` and `EventStream.swift`: the live updates. `EventStream` reads `GET /sessions/{code}/events` as Server-Sent Events and yields once per event; any event means "refresh". After a drop it reconnects with backoff (1, 2, 4, 8, then 15 seconds), reset by the next event.
