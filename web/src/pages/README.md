# Pages

One component per route, each setting its theme with `useTheme`.

- `Home.tsx` (`/`): create a Session or join one by its code.
- `Create.tsx` (`/create`): the Host's nickname and the Session Settings (Region, Streaming Services, Kids Mode, Shuffle).
- `SessionPage.tsx` (`/ABCD`): the join form for newcomers. For Members it's the Session itself: it follows the event stream and shows the Lobby, Voting, Match or out-of-movies phase from `components/`, plus leaving the Session.
