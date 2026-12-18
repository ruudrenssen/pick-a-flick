# Remembered declines and unlocked vote buttons

Approved by Rudy on 2026-12-18, after a test with a group of people.

## Why

Two findings from the group test:

1. **Vote buttons get disabled when someone else votes.** Every member votes on
   their own movie, so nobody should wait for anybody else.
2. **A second pick shows the same movies again.** After a match, the group
   started a new Session to pick a second movie and had to decline everything
   they had already declined.

Goal: voting never waits on other members, and a Decline keeps counting in
later Sessions.

## Cause

1. `Session.tsx` has one `busy` signal for everything. Every vote sends
   `pool_changed` to all members; each member's page then reloads the Session
   and the current Turn through `run()`, which sets `busy` and disables the
   buttons. `GET /current` can also check streaming services with TMDB first,
   so the lock can last a while. The current movie can't change during the
   reload (the server holds it per member), so the lock protects nothing.
2. Every Session starts from TMDB discover in popularity order and keeps no
   memory, so without Shuffle every Session begins with the same movies.

## Approaches considered (finding 2)

- **A. "Pick another" on Match:** the same Session goes on. Smallest change,
  but only for a second pick right away with the same people.
- **B. New Session carrying declines over:** new code, everyone rejoins.
- **C. Each phone remembers its declines (chosen by Rudy):** works for any
  later Session, even on another night, and also with a different group.
  Costs more to build, and a phone that has never been used brings nothing.

## Design

### Vote buttons (finding 1)

- Background reloads (after a Session event, or on first load) no longer set
  `busy`. Only the member's own actions do: vote, start, leave, load more,
  closest result, and change language.
- A reload that started before the member's own action and finishes after it
  is ignored, so it can't bring back a movie the member just voted on.
- Errors from background reloads still show as they do now.

### Remembered declines (finding 2)

- **What a phone remembers:** every movie its user Declined, and every movie
  that became the Session's match (the group has probably watched it).
  Approves are not remembered. Stored by TMDB movie id with the time it was
  added.
- **How long:** an entry expires 6 months after it was added. Declining or
  matching the same movie again resets that time.
- **Where:** web app local storage. The iPhone app follows later (Rudy:
  wait with iPhone for now).
- **Sending:** Create and Join send the remembered ids in a new optional
  field (`excluded`, an array of TMDB ids, capped to a sane length).
- **Server:** the Session keeps one excluded set, the union over all members.
  Excluded movies leave the fresh pool when a member joins, and later batches
  ("Load more movies") skip them too. Nobody can see whose list a movie came
  from. When a member leaves, their entries stay excluded for that Session (a
  veto that was already applied isn't taken back).
- **Forget option:** a small "Forget my declines" action next to the language
  picker clears this phone's list, after a confirm. New UI label in every
  locale.
- **Progress bar:** based on the Session's real pool size, not a fixed 250.
  The API gives the pool size next to `moviesLeft`.

## Non-goals

- No accounts, no list shared between phones, no server-side history.
- Approves are not carried over.
- No iPhone change in this round.

## Left to the builder

- The exact cap for `excluded` and the local storage key name.
- Where the forget action sits exactly, following the header style.
- If every movie in the first batch is excluded, the Session goes to
  "exhausted" as it does now, with "Load more movies".

## Tests

- Web: a second member votes and the first member's buttons stay enabled; a
  stale reload doesn't overwrite a newer Turn.
- Domain/API: excluded ids never become a Turn, also after Load more; union
  over members; expired entries are not sent.
- E2E: decline in one Session, start a new one on the same phone, the movie
  doesn't come back.
