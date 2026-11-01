# Components

The pieces the screens in `pages/` are built from. A component with its own layout has a CSS module next to it (`Name.module.css`); everything else comes from the global stylesheet.

- `Session`: a Member's view of the Session, shown by `SessionPage`. It follows the event stream, sets the poster and logo colours on Vote and Match, offers Leave session in the header, and shows one of the phases: `Lobby` (Members gather, the Host starts), `Voting` (the current movie with Approve and Decline), `Matched` (the Match), and `Exhausted` (the Movie Pool ran out: the Host can load more, and anyone can see the Closest Result).
- Movies: `MovieCard` (poster, star rating centred above the logo, genres, overview), with `Facts` (release year, countries, original language, age certification, values only; on Vote they sit at the top of the screen instead), `Credits` (Director, Writer, Music, top cast), `StarRating` and `StreamingServices` (on Match: which of the Host's streaming services the movie is on).
- Forms and lists: `JoinForm` (enter a Session Code on Home), `JoinSession` (a newcomer's nickname on `/ABCD`), `SessionCode` (the code, centred and large, in the Lobby and on Join), `Services` (pick streaming services on Create), `MemberList`, `LanguagePicker`.
- `Layout` (the app header above every screen), `Title` (a screen's heading as lettering, see `assets/titles/`), `ErrorMessage` (an error inside a screen) and `ErrorScreen` (a whole screen for Not Found or a lost Session).
