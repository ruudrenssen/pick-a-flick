# iPhone App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A native SwiftUI iPhone app with full parity with the web app, talking to the existing API unchanged.

**Architecture:** A new `ios/` Xcode project (described in `ios/project.yml`, generated with XcodeGen) next to `api/` and `web/`. The API client is generated from `api/openapi.json`; UI labels move to a shared top-level `locales/` folder that the web app imports and a Node script compiles into an Xcode String Catalog. One `@Observable SessionModel` per open session mirrors `web/src/components/Session.tsx`.

**Tech Stack:** Swift 6, SwiftUI, iOS 18, Swift Testing, XCUITest, swift-openapi-generator + runtime + URLSession transport, XcodeGen (dev tool only), Node 22 for the label script.

**Spec:** `docs/specs/2026-11-01-iphone-app-design.md`

## Global Constraints

- Minimum iOS 18. iPhone only (`TARGETED_DEVICE_FAMILY = 1`).
- Swift dependencies: `apple/swift-openapi-generator`, `apple/swift-openapi-runtime`, `apple/swift-openapi-urlsession`. Nothing else.
- No API changes.
- Push notifications are out of scope.
- The API base URL and the share link domain come from build settings (`API_BASE_URL`, `SHARE_BASE_URL`) per configuration, never hard-coded in Swift. moviematch.tech is temporary.
- One file per view, named after the web component it mirrors.
- Every new folder gets a `README.md`; keep the root `README.md` folder table current.
- IBM Plex Sans is the only font.
- `locales/en.json` is the source of truth and holds every key; other files hold any subset.
- Labels are looked up by the web keys (`"join.notFound"`) and keep `{name}` placeholders, filled by name in Swift exactly like web `t()`. (Refines the spec's positional `%1$@` mapping: named placeholders survive translations that reorder them, and both apps share one rule.)
- Voting threshold: one third of the card width. Reconnect backoff: 1, 2, 4, 8, then 15 seconds max.
- Behaviour already settled on the web carries over: no Match heading without Host services; Facts are values only (year, country, original language, certification), in the top row on Vote and in the card on Match; Kids Mode hidden where the region lacks it and then sent as `false`; leave dialog text by who leaves.
- Swift code cannot build in the Linux container: every Swift step is verified by the `iOS` workflow on GitHub Actions (`macos-15`) or on Rudy's Mac via Remote Control. Push and read the CI result before ticking a Swift verification step.
- Each task is one PR into `main` with a merge commit, as the repo does.

## Review Focus

1. **The event stream drops mid-session** (Wi-Fi to cellular, app backgrounded, API restart): the app reconnects with backoff, refreshes once connected, and never shows stale Lobby or turn. Test: Task 6 `reconnectsWithBackoffAndRefreshes`, Task 7 `foregroundRefreshesAndReconnects`.
2. **A second vote while one is in flight** (fast swipe then a button tap): exactly one vote is sent for the turn. Test: Task 7 `ignoresSecondVoteWhileBusy`.
3. **Reopening the app after the session expired** (12 h) or after being removed: the stored token gets a 401 or 404, the token is cleared, and the user lands on Join or Home, not in an error loop. Test: Task 7 `expiredSessionClearsTokenAndGoesHome`.
4. **A phone language without labels or with a region** (`sv-SE`, `pt-BR`, `nl-BE`): labels follow the API chain then English; the picker shows one option per base language. Test: Task 4 `fallsBackAlongChainToEnglish`, `optionsOnePerBaseLanguage`.
5. **A swipe released exactly around the threshold or flicked fast**: under one third springs back, at or over one third votes, and the haptic fires once per crossing. Test: Task 10 `SwipeDecisionTests`.

---

### Task 1: Move labels to `locales/`

**Files:**
- Move: `web/src/i18n/locales/*.json` and `README.md` → `locales/`
- Modify: `web/src/i18n/index.ts` (imports and `import.meta.glob` paths), `web/test/i18n.test.ts` (paths), `web/vite.config.ts` (`server.fs.allow: ['.', '../locales']`), `web/README.md` (Translations section), `web/src/i18n/README.md`, root `README.md` (folder table row for `locales/`)

**Interfaces:**
- Produces: `locales/<code>.json` (flat `{ key: text }`), read by the web app and by Task 2.

- [ ] **Step 1:** `git mv web/src/i18n/locales locales`, then point `index.ts` at `../../../locales/en.json` and the glob at `['../../../locales/*.json', '!../../../locales/en.json']` (and `fileFor` to match). Point the test's import and glob at `../../locales/`.
- [ ] **Step 2:** Run `cd web && npm run typecheck && npm test && npm run build`. Expected: all pass, unchanged test count.
- [ ] **Step 3:** Run `cd e2e && npm test` locally against Redis db 12 (or rely on CI). Expected: PASS.
- [ ] **Step 4:** Rewrite `locales/README.md`: both consumers (web imports, iOS via Task 2's script), how to add a language.
- [ ] **Step 5:** Commit `Move UI labels to a shared locales folder`.

### Task 2: String Catalog generator

**Files:**
- Create: `scripts/locales-to-xcstrings.mjs`, `scripts/locales-to-xcstrings.test.mjs`, `scripts/README.md`, `ios/PickAFlick/Resources/Localizable.xcstrings` (generated)
- Modify: `.github/workflows/web.yml` (new step), root `README.md`

**Interfaces:**
- Produces: `node scripts/locales-to-xcstrings.mjs [localesDir] [outFile]` (defaults `locales`, `ios/PickAFlick/Resources/Localizable.xcstrings`); exported `toXcstrings(files: Record<string, Record<string,string>>): object`.

Output shape (sorted keys, 2-space JSON, trailing newline, so the file is stable):
`{ "sourceLanguage": "en", "version": "1.0", "strings": { "<key>": { "extractionState": "manual", "localizations": { "<code>": { "stringUnit": { "state": "translated", "value": "<text>" } } } } } }`

- [ ] **Step 1: Write the failing tests** (`node:test`):
  - `includes every English key with an en localization`
  - `adds a language only for the keys its file has` (a `nl` file without `home.create` → no `nl` entry for that key)
  - `keeps {name} placeholders verbatim`
  - `is byte-stable` (two runs give identical output)
- [ ] **Step 2:** `node --test scripts/` → FAIL (module missing).
- [ ] **Step 3:** Implement `toXcstrings` and the CLI in `locales-to-xcstrings.mjs`, no dependencies.
- [ ] **Step 4:** `node --test scripts/` → PASS. Run the CLI to produce the catalog.
- [ ] **Step 5:** Add to `web.yml` (job root, before `npm ci`): run the script, then `git diff --exit-code ios/PickAFlick/Resources/Localizable.xcstrings || (echo "::error::Localizable.xcstrings is stale. Run 'node scripts/locales-to-xcstrings.mjs' and commit it." && exit 1)`, plus `node --test scripts/`.
- [ ] **Step 6:** Commit `Generate the iOS String Catalog from locales`.

### Task 3: Xcode project, tokens, CI

**Files:**
- Create: `ios/project.yml`, `ios/PickAFlick.xcodeproj` (generated, committed), `ios/PickAFlick/App/PickAFlickApp.swift`, `ios/PickAFlick/App/AppConfig.swift`, `ios/PickAFlick/App/Info.plist`, `ios/PickAFlick/Theme/Tokens.swift`, `ios/PickAFlick/Theme/ScreenTheme.swift`, `ios/PickAFlick/Fonts/IBMPlexSans-*.ttf` (300, 400, 500, 600, italics; JP and KR cuts), `ios/PickAFlickTests/TokensTests.swift`, `ios/PickAFlickTests/AppConfigTests.swift`, `.github/workflows/ios.yml`, `ios/README.md` and one README per folder
- Modify: root `README.md`, `.gitignore` (`ios/build/`, `xcuserdata/`, `*.xcresult`)

**Interfaces:**
- Produces:
  - `struct AppConfig { let apiBaseURL: URL; let shareBaseURL: URL; static let current: AppConfig; init(info: [String: Any]) throws }` reading `API_BASE_URL`, `SHARE_BASE_URL` from Info.plist.
  - `enum Size { static func step(_ n: Int) -> CGFloat }` = `16 * exp(Double(n) * 0.28402542)`, with `s5…s1 = step(-5…-1)`, `base = step(0)`, `l1…l5 = step(1…5)`, all `@ScaledMetric`-friendly; `enum Radius { static func nested(child: CGFloat, padding: CGFloat) -> CGFloat }`.
  - `enum ScreenTheme { case home, create, join, lobby, vote, match, nomatch, error }` with `screen`, `accent`, `ink`, `inkLabel`, `onAccent`, `field` colours copied from `web/src/styles/tokens.css`.
  - `Font.plex(_ size: CGFloat, weight: Font.Weight) -> Font`.
- `project.yml`: targets `PickAFlick` (app, iOS 18, iPhone), `PickAFlickTests` (unit), `PickAFlickUITests`; configurations `Debug` (`API_BASE_URL = http://localhost:3000`, `SHARE_BASE_URL = http://localhost:5173`), `Staging`, `Release` (values from `ios/Config/*.xcconfig`); bundle id `tech.pickaflick.app` (change once the domain is chosen); `NSAppTransportSecurity` allows local networking only in Debug; the three swift-openapi packages.

- [ ] **Step 1: Write the failing tests:** `sizeScaleMatchesWeb` (`Size.step(0) == 16`, `Size.step(1) ≈ 21.256` to 3 decimals, `Size.step(-1) ≈ 12.044`); `nestedRadiusAddsPadding` (`nested(child: 8, padding: 12) == 20`); `readsURLsFromInfo`; `throwsWhenAPIBaseURLMissing`.
- [ ] **Step 2:** Write `ios.yml`: `macos-15`, triggers on `pull_request` and `push` to `main` with paths `ios/**`, `locales/**`, `scripts/**`, `api/openapi.json`, `.github/workflows/ios.yml`. Steps: checkout, `brew install xcodegen`, `cd ios && xcodegen generate && git diff --exit-code PickAFlick.xcodeproj` (stale-project check), `xcodebuild test -project ios/PickAFlick.xcodeproj -scheme PickAFlick -only-testing:PickAFlickTests -destination 'platform=iOS Simulator,name=iPhone 16,OS=latest'`, upload `*.xcresult` on failure.
- [ ] **Step 3:** Push; CI → unit tests FAIL (types missing).
- [ ] **Step 4:** Implement `AppConfig`, `Tokens`, `ScreenTheme`, font registration (`UIAppFonts` in Info.plist), and an app that shows an empty `NavigationStack`.
- [ ] **Step 5:** Push; CI → PASS. Ask Rudy (Remote Control) for one Simulator launch screenshot.
- [ ] **Step 6:** Commit `Add the iOS project, design tokens and CI`.

### Task 4: Labels and language in Swift

**Files:**
- Create: `ios/PickAFlick/I18n/Labels.swift`, `ios/PickAFlick/I18n/LanguageStore.swift`, `ios/PickAFlickTests/LabelsTests.swift`, `ios/PickAFlickTests/LanguageStoreTests.swift`

**Interfaces:**
- Produces:
  - `struct Labels { init(chain: [String], lookup: (String, String) -> String?); func t(_ key: String, _ params: [String: String] = [:]) -> String }`. `lookup(code, key)` reads from `<code>.lproj` (bundle made with `Bundle(path:)`), returning nil when the key is absent there. Falls to `en`, then to the key itself.
  - `func normalizeLanguage(_ raw: String?) -> String?`, `func baseLanguage(_ code: String) -> String`, `func defaultChain(_ code: String) -> [String]` (same results as web).
  - `func languageOptions(_ languages: [Components.Schemas.Language], current: String, hasLabels: (String) -> Bool) -> [Components.Schemas.Language]` (port of web).
  - `@Observable final class LanguageStore { var language: String; var labels: Labels; func choose(_ code: String); func setFallbackChains(_ chains: [String: [String]]) }`; initial value from `UserDefaults` key `pick-a-flick:language`, else first of `Locale.preferredLanguages` with labels, else `en-US`.
  - SwiftUI: `@Environment(LanguageStore.self)`; views call `labels.t("home.create")`.

- [ ] **Step 1: Write the failing tests**, porting `web/test/i18n.test.ts` cases with the same values: `normalizesBrowserCodes`, `defaultChainRegionBaseEnglish`, `optionsOnePerBaseLanguage` (`["en","nl"]`, and `["en","nl-NL"]` when current is `nl-NL`, `sv` skipped), `fillsPlaceholdersByName`, `leavesUnknownPlaceholder`, `fallsBackAlongChainToEnglish` (`fy` chain `["nl","en-US"]` → Dutch `"Nieuwe sessie"`; `sv-SE` → `"Create a session"`), `remembersChoice` (UserDefaults suite per test), `startsFromPreferredLanguages`.
- [ ] **Step 2:** Push; CI FAIL.
- [ ] **Step 3:** Implement. `Components.Schemas.Language` comes from Task 5; until then define the test fixture via a local `struct LanguageOption { code, englishName, nativeName, fallbacks }` and make `languageOptions` generic over a protocol `LanguageLike` both conform to.
- [ ] **Step 4:** Push; CI PASS. Commit `Add labels and language choice to the iOS app`.

### Task 5: Generated API client

**Files:**
- Create: `ios/PickAFlick/API/openapi.json` (symlink to `../../../api/openapi.json`), `ios/PickAFlick/API/openapi-generator-config.yaml` (`generate: [types, client]`, `accessModifier: internal`), `ios/PickAFlick/API/APIClient.swift`, `ios/PickAFlick/API/APIError.swift`, `ios/PickAFlickTests/APIClientTests.swift`, `ios/PickAFlickTests/Fakes/FakeTransport.swift`
- Modify: `ios/project.yml` (generator build plugin on the app target), `api/README.md` (iOS is a consumer of `openapi.json`)

**Interfaces:**
- Produces:
  - `enum APIError: Error, Equatable { case notFound, alreadyStarted, unauthorized, timeout, other(String) }` (`alreadyStarted` = 409 on join; `unauthorized` = 401).
  - `protocol SessionAPI: Sendable` with one async throwing method per route the app uses: `regions(language:)`, `providers(region:language:)`, `kidsRatings()`, `languages()`, `create(nickname:language:settings:) -> Joined`, `join(code:nickname:language:) -> Joined`, `session(code:) -> SessionView`, `current(code:) -> Turn`, `vote(code:movieId:approve:)`, `start(code:)`, `loadMore(code:)`, `closest(code:)`, `setLanguage(code:language:)`, `leave(code:)`, `eventsURL(code:token:) -> URL`. Types are the generated `Components.Schemas.*` (aliases `Joined`, `SessionView`, `Turn`, `Movie`, `Settings`).
  - `final class APIClient: SessionAPI { init(baseURL: URL, transport: any ClientTransport = URLSessionTransport(), token: @escaping @Sendable () -> String?) }`, adding `Authorization: Bearer <token>` through a `ClientMiddleware`.

- [ ] **Step 1: Write the failing tests** with `FakeTransport` (records requests, returns canned status and JSON): `addsBearerToken`, `omitsTokenWhenNone`, `mapsStatusesToErrors` (404 → `.notFound`, 409 → `.alreadyStarted`, 401 → `.unauthorized`, `URLError(.timedOut)` → `.timeout`), `eventsURLCarriesToken` (`/sessions/ABCD/events?token=t%2B1` for token `t+1`).
- [ ] **Step 2:** Push; CI FAIL.
- [ ] **Step 3:** Implement. Map each `Operations.*.Output` case to the value or `APIError`.
- [ ] **Step 4:** Push; CI PASS. Commit `Generate the iOS API client from the OpenAPI document`.

### Task 6: Event stream

**Files:**
- Create: `ios/PickAFlick/API/EventStream.swift`, `ios/PickAFlick/API/SSEParser.swift`, `ios/PickAFlickTests/SSEParserTests.swift`, `ios/PickAFlickTests/EventStreamTests.swift`

**Interfaces:**
- Produces:
  - `struct SSEParser { mutating func feed(line: String) -> String? }` returns the event name when a blank line ends an event (`event:` field, default `"message"`), ignores `:` comments and `data:`.
  - `final class EventStream { init(url: URL, lines: @escaping (URL) async throws -> AsyncThrowingStream<String, Error>, sleep: @escaping (Duration) async throws -> Void = { try await Task.sleep(for: $0) }); func events() -> AsyncStream<Void> }`. Each parsed event and each successful (re)connect yields one `Void` ("refresh now"). On error or end it waits 1, 2, 4, 8, 15, 15 … seconds, resetting after an event arrives. Cancelling the consuming task stops it. Production `lines` uses `URLSession.shared.bytes(from:)`.lines`.

- [ ] **Step 1: Write the failing tests:** `parsesNamedEvent` (`event: member_joined`, `data: {}`, `""` → `"member_joined"`), `ignoresComments`, `defaultsToMessage`, `reconnectsWithBackoffAndRefreshes` (fake `lines` fails three times then yields one event; recorded sleeps `[1s, 2s, 4s]`, refreshes yielded = connect + event), `resetsBackoffAfterEvent`, `capsAt15Seconds`.
- [ ] **Step 2:** Push; CI FAIL. **Step 3:** Implement. **Step 4:** Push; CI PASS. Commit `Add the iOS event stream with reconnect`.

### Task 7: Tokens and SessionModel

**Files:**
- Create: `ios/PickAFlick/Session/TokenStore.swift`, `ios/PickAFlick/Session/SessionModel.swift`, `ios/PickAFlick/Session/LeaveText.swift`, `ios/PickAFlickTests/Fakes/FakeAPI.swift`, `ios/PickAFlickTests/SessionModelTests.swift`, `ios/PickAFlickTests/TokenStoreTests.swift`, `ios/PickAFlickTests/LeaveTextTests.swift`

**Interfaces:**
- Consumes: `SessionAPI`, `APIError`, `EventStream`, `LanguageStore`.
- Produces:
  - `protocol TokenStore { func token(for code: String) -> String?; func save(_ token: String, for code: String); func remove(for code: String) }`; `KeychainTokenStore` (service `pick-a-flick.member`, account = code) and `MemoryTokenStore` for tests.
  - `@MainActor @Observable final class SessionModel { init(code: String, api: SessionAPI, tokens: TokenStore, events: (URL) -> EventStream); var session: SessionView?; var turn: Turn?; var busy: Bool; var error: APIError?; var exit: Exit? ; func refresh() async; func vote(approve: Bool) async; func start() async; func loadMore() async; func closest() async; func leave() async; func setLanguage(_ code: String) async; func connect() async; func appBecameActive() async; func appWentBackground() }` with `enum Exit { case join, home }`. `run(_:)` sets `busy`, returns early when already busy, maps `.unauthorized` → clear token + `exit = .join`, `.notFound` → clear token + `exit = .home`, others → `error`.
  - `func leaveText(_ view: SessionView, labels: Labels) -> String` (port of `leaveText` in `Session.tsx`: `leave.introLast`, `leave.introHost`, `leave.introLockedHost`, else `leave.intro`; next Host = first other member in join order).

- [ ] **Step 1: Write the failing tests** with `FakeAPI` (records calls, scripted results): `refreshLoadsSessionAndTurnWhileVoting`, `refreshSkipsTurnInLobby`, `ignoresSecondVoteWhileBusy` (two concurrent `vote` calls → one API vote), `unauthorizedClearsTokenAndExitsToJoin`, `expiredSessionClearsTokenAndGoesHome` (404), `otherErrorsShowAsNotice`, `eventTriggersRefresh`, `foregroundRefreshesAndReconnects`, `leaveClearsToken`, `setLanguagePatchesThenRefreshes`, `tokenStoreRoundTrip` (Memory and Keychain), and `leaveText` cases for alone, Host with others before start, Host after start, guest.
- [ ] **Step 2:** Push; CI FAIL. **Step 3:** Implement. **Step 4:** Push; CI PASS. Commit `Add the iOS session model`.

### Task 8: Home, Create, Join, and UI test harness

**Files:**
- Create: `ios/PickAFlick/App/RootView.swift` (`NavigationStack` with `enum Route: Hashable { case create, session(String) }`), `ios/PickAFlick/Screens/HomeView.swift`, `CreateView.swift`, `JoinView.swift`, `SessionView.swift` (status switch shell), `NotFoundView.swift`, `ios/PickAFlick/Components/Title.swift`, `Notice.swift`, `LanguagePicker.swift`, `Services.swift`, `JoinForm.swift`, `ErrorMessage.swift`, `ios/PickAFlick/Resources/Assets.xcassets` (art and titles), `ios/scripts/import-art.sh`, `ios/PickAFlick/Components/FlagEmoji.swift`, `ios/PickAFlickTests/FlagEmojiTests.swift`, `ios/PickAFlickUITests/Backend.swift`, `ios/PickAFlickUITests/CreateJoinTests.swift`
- Modify: `.github/workflows/ios.yml` (UI test job)

**Interfaces:**
- Produces:
  - `Title(_ screen: TitleArt, label: String)`: shows the lettering image only when the language's base is `en` or the art is `anyLanguage` (home), else the label as text; accessibility label always `label`.
  - `Notice(kind: .error | .warning, text:)` with tokens `errorBg/errorInk`, `warningBg/warningInk`.
  - `func flagEmoji(_ region: String) -> String` ("" unless exactly two letters A–Z).
  - `import-art.sh` (macOS, `sips`): converts `web/src/assets/art/*-900.webp` to PNG @3x and `web/src/assets/titles/*.webp` to PNG with alpha, into the asset catalog. Run on Rudy's Mac or CI; committed output.
  - UI tests launch the app with `-API_BASE_URL http://127.0.0.1:3100` (AppConfig reads launch arguments in Debug before Info.plist). `Backend` helper calls the API directly (create/join/vote) with `URLSession`.
- Create: region picker with flag emojis; services multi-select; Kids Mode toggle hidden when `kidsRatings` lacks the region, sent as `false`; Shuffle toggle. Join: Leave link home in the toolbar; session code shown like Lobby; 404 → error Notice, 409 → warning Notice.

- [ ] **Step 1: Write the failing tests:** `flagEmoji` (`"NL"` → 🇳🇱, `"nl"`/`"NLD"` → ""), and UI tests `createsSessionAndShowsLobbyCode`, `joinUnknownCodeShowsError`, `joinStartedSessionShowsWarning`.
- [ ] **Step 2:** Add the `ui-tests` job to `ios.yml`: `brew install redis && brew services start redis`, Node 22, `npm ci` in `api` and `e2e`, start `node e2e/fake-tmdb.ts` (`FAKE_TMDB_PORT=3101`) and the API (`npx tsx src/server.ts`, `PORT=3100`, `REDIS_URL=redis://localhost:6379/11`, `TMDB_BASE_URL=http://127.0.0.1:3101`, `TMDB_TOKEN=fake`) in the background, wait for `/health`, then `xcodebuild test -only-testing:PickAFlickUITests`.
- [ ] **Step 3:** Push; CI FAIL. **Step 4:** Implement screens and run `import-art.sh` on the Mac. **Step 5:** Push; CI PASS; screenshots of Home, Create, Join from Rudy's Mac.
- [ ] **Step 6:** Commit `Add Home, Create and Join to the iOS app`.

### Task 9: Lobby

**Files:**
- Create: `ios/PickAFlick/Components/Lobby.swift`, `MemberList.swift`, `SessionCode.swift`, `LeaveButton.swift` (toolbar button + confirmation dialog using `leaveText`), `ios/PickAFlickUITests/LobbyTests.swift`

**Interfaces:**
- Consumes: `SessionModel`, `leaveText`, `AppConfig.shareBaseURL`.
- Produces: `ShareLink(item: shareBaseURL.appending(path: code), message: labels.t("session.shareText", ["url": …]))`; Host sees Start; members list with `session.moreMembers` overflow as on the web.

- [ ] **Step 1: Write the failing UI tests:** `secondMemberAppearsLive` (Backend joins → name appears without interaction), `hostStartsSession` (→ vote screen), `leaveAloneEndsSession` (dialog shows `leave.introLast`, confirm → Home).
- [ ] **Step 2:** Push; FAIL. **Step 3:** Implement. **Step 4:** Push; PASS; Lobby and leave dialog screenshots. Commit `Add the Lobby to the iOS app`.

### Task 10: Vote with swipe

**Files:**
- Create: `ios/PickAFlick/Components/Voting.swift`, `RemoteImage.swift` (shared `ImageLoader` over a `URLCache` of 50 MB memory / 200 MB disk, used for posters, logos and cast photos), `SwipeCard.swift`, `SwipeDecision.swift`, `MovieCard.swift`, `Facts.swift`, `Credits.swift`, `StarRating.swift`, `ios/PickAFlickTests/SwipeDecisionTests.swift`, `ios/PickAFlickUITests/VoteTests.swift`

**Interfaces:**
- Produces:
  - `struct SwipeDecision { static func outcome(offset: CGFloat, width: CGFloat) -> Outcome }` with `enum Outcome { case approve, decline, none }`: `|offset| >= width / 3` decides by sign. `static func crossed(from: CGFloat, to: CGFloat, width: CGFloat) -> Bool` true only when the threshold is crossed outward between two drag positions (drives the single haptic).
  - `SwipeCard` rotates by `offset / width * 8` degrees, tints with the approve/decline colours scaled by progress, uses `UIImpactFeedbackGenerator(style: .light)` on crossing, flies off (or fades with Reduce Motion), and exposes `accessibilityAction(named: labels.t("vote.approve"))` and `"vote.decline"`.
  - Decline/Approve buttons below call the same `SessionModel.vote(approve:)`.
- Facts in the top row on Vote; genres on their own centred line; StarRating centred above the title (TMDB `vote_average`), fading in with it.

- [ ] **Step 1: Write the failing tests:** `ImageLoaderTests.servesSecondLoadFromCache` (fake `URLProtocol` counts requests: two loads of one URL → one request), `SwipeDecisionTests`: `underThirdIsNone` (offset 99, width 300), `atThirdApproves` (100, 300), `leftDeclines` (-100, 300), `crossingFiresOnceOutward` (0→120 true, 120→150 false, 120→90 false, 90→110 true), and UI tests `swipeRightApproves`, `buttonDeclineShowsNextMovie`, `voteToMatch` (Backend second member approves the same movie → Match screen).
- [ ] **Step 2:** Push; FAIL. **Step 3:** Implement. **Step 4:** Push; PASS; Vote screenshots mid-swipe from Rudy's Mac. Commit `Add swipe voting to the iOS app`.

### Task 11: Match, Out of movies, movie colours

**Files:**
- Create: `ios/PickAFlick/Components/Matched.swift`, `Exhausted.swift`, `StreamingServices.swift`, `PosterBackground.swift` (radial veil 40% centre → 80% edges in the screen colour; fades in once poster and logo load, then the title), `ios/PickAFlick/Theme/LogoColours.swift`, `ios/PickAFlickTests/LogoColoursTests.swift`

**Interfaces:**
- Produces:
  - `func pickColours(_ rgba: [UInt8]) -> ThemeColours?` and `func contrast(_ a: RGB, _ b: RGB) -> Double`, an exact port of `web/src/logoColours.ts` (3-bit buckets, `MIN_SHARE = 0.05`, `MIN_CONTRAST = 4.5`, `ON_ACCENT = #18181c`, `FIELD = rgb(23,23,24)`, `ink = mix(accent, white, 0.875)`, `shade = mix(accent, black, 0.95)`, sample 64×64).
  - `func logoColours(_ url: URL) async -> ThemeColours?` (download, draw into a 64×64 `CGContext`, read pixels).
  - Match: success haptic (`UINotificationFeedbackGenerator().notificationOccurred(.success)`) and a reveal animation; "It's a match! Watch it on" heading only when there are Host services; tapping a service opens its link.

- [ ] **Step 1: Write the failing tests**, the four `pickColours` cases from `web/test/logoColours.test.ts` with the same pixel runs and assertions, plus UI test `matchShowsServicesHeadingOnlyWithServices`.
- [ ] **Step 2:** Push; FAIL. **Step 3:** Implement. **Step 4:** Push; PASS; Match screenshots. Commit `Add Match and movie colours to the iOS app`.

### Task 12: Polish

**Files:**
- Create: `ios/PickAFlick/Components/ErrorScreen.swift` (e401/e404/e408/e500 art), `ios/PickAFlick/App/UniversalLinks.swift`, `ios/PickAFlickTests/UniversalLinksTests.swift`, `ios/PickAFlick/Resources/Assets.xcassets/AppIcon.appiconset`
- Modify: `ios/project.yml` (Associated Domains entitlement present but commented out until the paid account), `ios/README.md` (running on your own iPhone with a free account, what changes with the paid one)

**Interfaces:**
- Produces: `func sessionCode(from url: URL, shareBase: URL) -> String?` (host matches `shareBase`, path is exactly 4 letters, uppercased); `RootView.onOpenURL` pushes `.session(code)`.

- [ ] **Step 1: Write the failing tests:** `parsesCodeFromShareLink` (`https://moviematch.tech/abcd` → `"ABCD"`), `rejectsOtherHosts`, `rejectsLongerPaths`.
- [ ] **Step 2:** Push; FAIL. **Step 3:** Implement, then an accessibility pass: VoiceOver labels on every control, Dynamic Type up to AX3 without clipping, Reduce Motion. **Step 4:** Push; PASS; final screenshot set. Commit `Polish the iOS app`.

Done when all twelve PRs are merged, CI is green, and Rudy has run the app on their own iPhone. TestFlight, App Store submission and Universal Links follow the paid Apple Developer account.
