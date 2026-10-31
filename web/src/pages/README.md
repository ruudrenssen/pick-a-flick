# Pages

One component per route, each setting its theme with `useTheme`.

- `Home.tsx` (`/`): create a Session or join one by its code.
- `Create.tsx` (`/create`): the Host's nickname and the Session Settings (Region, Streaming Services, Kids Mode, Shuffle).
- `SessionPage.tsx` (`/ABCD`): `JoinSession` for newcomers, `Session` for Members (both in `components/`), and the lost-Session screen when the API no longer knows the Member.
- `NotFound.tsx` (any other path): the Not Found screen.
