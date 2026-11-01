# Screens

One view per screen, matching `web/src/screens/`.

- `HomeView.swift`: join by code, or create a Session.
- `CreateView.swift`: nickname, region (with flags), streaming services, Kids Mode (only where the region has it) and Shuffle.
- `JoinView.swift`: a newcomer picks a nickname. A missing Session shows an error, one that has started a warning.
- `SessionScreen.swift`: a Session by its code: Join when this device has no member token, otherwise the Session, switching on its status and following its event stream while the app is in the foreground.
