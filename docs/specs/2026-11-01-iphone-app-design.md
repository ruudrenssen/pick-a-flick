# iPhone app design

Status: approved in conversation on 2026-11-01, written spec awaiting review.

## Goal

A native iPhone app for Pick a Flick, written in Swift, that does everything the web app does. It talks to the existing API without changes.

Why an app when the PWA exists (Rudy's two reasons):

1. **App Store presence**, so people can find and install it.
2. **A native feel**: haptics, swipe to vote, the system share sheet, links that open the app.

Push notifications are **not** a goal. Don't add them unless asked.

Success means a Host can create a session on the iPhone, other members can join from the app or the web, everybody votes with swipes or buttons, and the match shows where to watch it, in every language the web app has labels for.

## Decisions

| Topic | Decision |
| --- | --- |
| Scope at launch | Full parity with the web app: Home, Create (region, services, Kids Mode, Shuffle), Join, Lobby, Vote, Match, Out of movies, Leave, language picker |
| Minimum iOS | iOS 18 |
| UI framework | SwiftUI with `@Observable` models |
| Dependencies | Apple's swift-openapi-generator (and its runtime and URLSession transport). Nothing else |
| Voting | Swipe the card (right approves, left declines) with a haptic at the threshold. The Decline and Approve buttons stay |
| Sharing with web | API client generated from `api/openapi.json`. UI labels move to a top-level `locales/` folder that both apps read. Artwork comes from the same originals |
| Build and test | GitHub Actions on a macOS runner for every PR. Screenshots taken in Xcode on Rudy's Mac through Remote Control |
| Apple account | No paid Apple Developer account yet. The free account runs the app on Rudy's own iPhone. TestFlight, the App Store and Universal Links wait for the paid one |

## 1. Structure

### Shared labels: `locales/`

The ten label files (`en`, `nl`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `el`, `ru`) move from `web/src/i18n/locales/` to `locales/` at the repo root. `en.json` stays the source of truth and holds every key. Other files hold any subset.

- The web app imports them from the new path. Its behaviour doesn't change, and its i18n test moves with it.
- `scripts/locales-to-xcstrings` (Node, no dependencies) turns the JSON files into `ios/PickAFlick/Localizable.xcstrings`. It maps placeholders: `{name}` becomes a positional `%1$@`, and a placeholder that is a count (`{count}`) becomes `%1$lld`. The Swift code calls labels by the same keys (`"join.notFound"`).
- CI regenerates the catalog and fails when the committed one differs, the same way it guards `web/src/api/schema.d.ts`.
- `locales/README.md` explains both consumers and how to add a language.

### The app: `ios/`

One Xcode project, `ios/PickAFlick.xcodeproj`, with one app target `PickAFlick`, a unit test target `PickAFlickTests` and a UI test target `PickAFlickUITests`. Folders mirror `web/src`, one file per view:

| Folder | Holds |
| --- | --- |
| `App/` | `PickAFlickApp`, configuration (`AppConfig`), root navigation |
| `API/` | `openapi.json` (a symlink to `api/openapi.json`, which the generator plugin needs inside the target), `openapi-generator-config.yaml`, the `APIClient` wrapper, `EventStream` |
| `Session/` | `SessionModel`, `TokenStore` (Keychain) |
| `Screens/` | `HomeView`, `CreateView`, `JoinView`, `SessionView`, `NotFoundView` |
| `Components/` | One view per web component: `MovieCard`, `Facts`, `Credits`, `StarRating`, `MemberList`, `SessionCode`, `Notice`, `StreamingServices`, `Services`, `Lobby`, `Voting`, `SwipeCard`, `Matched`, `Exhausted`, `Title`, `LanguagePicker`, `ErrorScreen` |
| `Theme/` | Design tokens and per-screen themes, `LogoColours` |
| `I18n/` | Language selection and fallback |
| `Assets.xcassets` | Artwork, title lettering, app icon, colours |
| `Fonts/` | IBM Plex Sans |

Every folder gets a README.md, as the rest of the repo has.

### Look

- **Font:** IBM Plex Sans, bundled. It is the only font, as on the web. Japanese and Korean use the Plex JP and KR cuts.
- **Artwork and title lettering:** made from the originals in Rudy's `artwork/` folder as HEIC (artwork) and PNG with alpha (lettering) at @2x and @3x. Lettering drawn in English shows only for English, other languages get the translated text, and the accessible label is always the translated text, the same rule as the web `Title`.
- **Tokens:** a Swift `Theme` with the same names as `web/src/styles/tokens.css`: the size scale (`base * exp(n * 0.28402542)`, `s5`…`l5`, scaled with Dynamic Type), nested radii (parent = child + padding), colours, and one theme per screen.

### Configuration

The API base URL is a build setting per configuration (`Debug` → `http://localhost:3000`, `Staging`, `Release`), read from `Info.plist` into `AppConfig`. The share link domain is a separate setting. Neither is hard-coded in Swift, because moviematch.tech is temporary.

### CI

A new `.github/workflows/ios.yml` runs on `macos-latest` for PRs that touch `ios/`, `locales/`, `scripts/` or `api/openapi.json`. It:

1. checks the generated `Localizable.xcstrings` is current,
2. builds the app for the Simulator,
3. runs the unit tests,
4. runs the UI tests against the real API, Redis and the fake TMDB (see Testing).

The web workflow also triggers on `locales/` changes.

## 2. Screens and native feel

### Navigation

A `NavigationStack` with Home, Create and a Session screen per code. The Session screen switches between Lobby, Vote, Match and Out of movies, as `Session.tsx` does. Errors use the same e401/e404/e408/e500 artwork. Leave session and the language picker sit in the toolbar, where the web shows them in the header. On Join, a Leave link goes back home, as on the web.

### Views

Each view matches a web component one to one, so a change on one side is easy to find on the other. The behaviour already settled on the web carries over, for example:

- Match has no heading of its own. "It's a match! Watch it on" heads the services, and with no Host services there is no heading at all.
- Facts are values only (year, country, original language, certification). On Vote they sit in the top row of the screen, on Match in the card.
- Genres sit on their own centred line. The star rating sits centred above the title and fades in with it.
- Kids Mode is a single toggle, hidden where the region has no Kids Mode.
- Region options show a flag emoji.
- The leave dialog text depends on who leaves (alone, Host with others, Host after start), naming the next Host.

### Voting

- The poster card follows the finger and tilts slightly.
- Past a third of the screen width a light haptic ticks once, and the card tints green (approve) or red (decline). Moving back under the threshold removes the tint.
- Letting go past the threshold flies the card off and sends the vote. Letting go before it springs the card back.
- The Decline and Approve buttons stay below the card and animate the same way.
- VoiceOver gets "Approve" and "Decline" as custom actions on the card.
- With Reduce Motion on, the card fades instead of flying.

### Native touches

- A success haptic and a short reveal animation on a match.
- The system share sheet for the invite link (`session.shareText`).
- "Watch on" items open the streaming service's app or site when tapped.
- Dynamic Type and Reduce Motion are respected throughout.

### Movie colours

Vote and Match take their colours from the movie logo. `LogoColours` ports `web/src/logoColours.ts` (same algorithm and contrast rule), and the poster gets the same radial veil (40% centre, 80% edges). The poster fades in once both poster and logo have loaded, then the title.

### Links that open the app

The app handles `https://<share domain>/<CODE>` as a Universal Link and opens Join. This needs an Associated Domains entitlement and an `apple-app-site-association` file served by the web host, both of which need the paid account. Until then the code is built but the entitlement is off, and people type the code on Home.

## 3. Data and live updates

### API client

swift-openapi-generator runs as a build plugin on `api/openapi.json` and generates the types and calls. A small `APIClient` wraps it:

- adds the base URL and the `Authorization: Bearer <token>` header,
- maps failures to the cases the web shows: not found, already started, lost token (401), timeout, other.

### SessionModel

One `@Observable SessionModel` per open session, the Swift counterpart of `Session.tsx`:

- holds the session view, the current turn and a busy flag,
- runs every API action through one `run` function that sends a 401 back to Join and shows other errors as a Notice,
- `refresh()` fetches the session, and the turn while voting.

### Live updates

`EventStream` reads `GET /sessions/{code}/events?token=…` with `URLSession.bytes` and parses Server-Sent Events. As on the web, any event means "refresh". It reconnects with backoff (1, 2, 4, 8, max 15 seconds) after a drop. When the app returns from the background it reconnects and refreshes at once, and it closes the stream when the app goes to the background.

### Member tokens

Stored per session code in the Keychain, so reopening the app rejoins the session. Cleared on Leave and on a 401.

### Language

The starting language is the first of the iPhone's preferred languages that has labels, else English. The in-app picker offers the same options as the web (`languageOptions` rules, one per base language) and remembers the choice in `UserDefaults`. A change calls `PATCH /sessions/{code}/members/me` and refreshes, as the web does. Labels fall back along the chain from `GET /catalog/languages`, ending in English.

### Images

Posters, logos and cast photos load through a shared image loader backed by `URLCache`, so going back and forth doesn't reload them.

### API changes

None.

## 4. Testing and delivery

### Unit tests (Swift Testing)

- `SessionModel` against a fake `APIClient`: create, join, vote, refresh on event, 401 goes back to Join, errors become a Notice.
- `EventStream`: parsing, reconnect backoff, background and foreground.
- `LogoColours`: the same cases as `web/test/logoColours.test.ts`.
- Language choice, picker options and label fallback.
- `TokenStore` round trip.

### Labels

- The existing check (every locale has every English key, with matching placeholders) runs on `locales/`.
- The catalog generator has its own Node test (placeholder mapping, fallback to English).
- CI fails on a stale `Localizable.xcstrings`.

### UI tests (XCUITest)

Run on the Simulator against the real API, Redis and the fake TMDB from `e2e/fake-tmdb.ts`, as the Playwright suite does. One Simulator can't run two copies of the app, so the second member joins and votes through the API. Flows: create a session, see the second member in the Lobby, start, vote to a match, see the match. A second flow joins by code. A third leaves.

### Screenshots

Every PR that changes how something looks gets screenshots from the Simulator on Rudy's Mac through Remote Control.

### Delivery order

Small PRs, each green on CI:

1. Move labels to `locales/` (web only).
2. Xcode project, CI workflow, catalog generator, fonts and tokens.
3. API client, `EventStream`, `TokenStore`, `SessionModel`.
4. Home, Create, Join.
5. Lobby with share sheet and leave.
6. Vote with swipe and haptics.
7. Match, Out of movies, movie colours.
8. Polish: error screens, accessibility pass, app icon.

App Store submission, TestFlight and Universal Links follow once Rudy has the paid Apple Developer account.

## Out of scope

- Push notifications.
- iPad layout (it runs as a scaled iPhone app).
- Android.
- API changes.
