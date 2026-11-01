# Pick a Flick for iPhone

The native iPhone app: Swift and SwiftUI, iOS 18 and newer. Its design is in [docs/specs/2026-11-01-iphone-app-design.md](../docs/specs/2026-11-01-iphone-app-design.md) and its build plan in [docs/plans/2026-11-01-iphone-app.md](../docs/plans/2026-11-01-iphone-app.md).

## Run it

The Xcode project is generated from `project.yml` with [XcodeGen](https://github.com/yonaskolb/XcodeGen) and isn't committed:

```sh
brew install xcodegen
cd ios
xcodegen generate
open PickAFlick.xcodeproj
```

Run `xcodegen generate` again after pulling changes that add files. The Debug build talks to the API on `http://192.168.2.200:3000`, the development Mac's address on the local network (see [api/README.md](../api/README.md)); change it in `Config/Debug.xcconfig` if your Mac's address differs.

## On your own iPhone

A free Apple account is enough to run the app on your own iPhone:

1. In Xcode, open Settings → Accounts and add your Apple ID.
2. Select the PickAFlick target → Signing & Capabilities, tick "Automatically manage signing" and pick your Personal Team. If the bundle id `tech.pickaflick.app` is taken, change it to something of your own.
3. Connect the iPhone, pick it as the run destination and press ⌘R. The first time, trust the developer in the iPhone's Settings → General → VPN & Device Management.

Apps signed with a free account stop opening after seven days; run them from Xcode again. Debug builds talk to the Mac's local network address set in `Config/Debug.xcconfig`, so the iPhone has to be on the same network as the Mac; otherwise use the Staging configuration.

### With a paid Apple Developer account

- **TestFlight and the App Store**: archive with the Release configuration.
- **Share links that open the app** (Universal Links): uncomment the entitlement in `project.yml` (with the real share domain), and serve `/.well-known/apple-app-site-association` from that domain, naming the team id and bundle id. The app already handles the links (`App/UniversalLinks.swift`).

## What's where

- [PickAFlick/](PickAFlick/): the app's sources and resources.
- [PickAFlickTests/](PickAFlickTests/): unit tests.
- [PickAFlickUITests/](PickAFlickUITests/): UI tests against the real API.
- [scripts/](scripts/): build helpers.
- [Config/](Config/): API and share link URLs per build configuration.
- `project.yml`: the Xcode project description.

CI (`.github/workflows/ios.yml`) generates the project and runs the unit and UI tests on macOS for every PR that touches `ios/`, `locales/`, `scripts/`, `api/` or `e2e/fake-tmdb.ts`.
