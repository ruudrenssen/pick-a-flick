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

Run `xcodegen generate` again after pulling changes that add files. The Debug build talks to the API on `http://localhost:3000` (see [api/README.md](../api/README.md)).

## What's where

- [PickAFlick/](PickAFlick/): the app's sources and resources.
- [PickAFlickTests/](PickAFlickTests/): unit tests.
- [PickAFlickUITests/](PickAFlickUITests/): UI tests against the real API.
- [scripts/](scripts/): build helpers.
- [Config/](Config/): API and share link URLs per build configuration.
- `project.yml`: the Xcode project description.

CI (`.github/workflows/ios.yml`) generates the project and runs the unit and UI tests on macOS for every PR that touches `ios/`, `locales/`, `scripts/` or `api/openapi.json`.
