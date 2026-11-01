# PickAFlickUITests

UI tests (XCUITest) that drive the app on the Simulator against the real API, Redis and the fake TMDB from [e2e/fake-tmdb.ts](../../e2e/fake-tmdb.ts), as the Playwright suite does.

- `Backend.swift` and `Backend+Vote.swift`: the other members. One Simulator can't run two copies of the app, so they join, start and vote through the API directly. It also launches the app pointed at the test API (`API_BASE_URL` in the launch environment, read by Debug builds only).
- `CreateJoinTests.swift`: create a session, join an unknown code, join a started session.
- `LobbyTests.swift`: a second member appears live, the Host starts, leaving alone ends the session.
- `VoteTests.swift`: swipe right approves, Decline shows the next movie, voting to a match.
- `MatchTests.swift`: the Match heads the streaming services only when the movie is on one of them.

Waits for anything that comes from the API allow 30 seconds: the first test of a run starts a cold Simulator and app, which can take well over 10.

CI starts the backend in the `ui-tests` job of `.github/workflows/ios.yml`. To run them locally, start the same three services (API on port 3100, fake TMDB on 3101, see that job) and press ⌘U in Xcode.
