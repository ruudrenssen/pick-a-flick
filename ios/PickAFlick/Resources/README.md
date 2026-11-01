# Resources

- `Localizable.xcstrings`: the UI labels, generated from [/locales](../../../locales/) by `scripts/locales-to-xcstrings.mjs`. Never edit it by hand, in Xcode or otherwise: change the JSON and rerun the script.
- `Assets.xcassets`: the app icon (a placeholder made from the Home artwork and lettering), the screen artwork (`art-<screen>`) and title lettering (`title-<screen>`), built from the web app's copies by [ios/scripts/import-art.py](../../scripts/import-art.py).
