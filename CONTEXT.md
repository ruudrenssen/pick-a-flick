# Pick a Flick

A group picks one movie to watch together by voting until everyone approves the same movie.

## Language

**Session**:
One group's attempt to pick a movie, from creation until it expires 12 hours later.
_Avoid_: room, game, lobby

**Session Code**:
The 4-letter code that identifies an open Session. Others join with it or with the share link.

**Host**:
The Member who created the Session. Only the Host configures it, starts it, and decides what happens when the movies run out. If the Host leaves, the longest-present Member becomes Host.
_Avoid_: creator, organizer, admin

**Member**:
A person in a Session, known only by a nickname. There are no accounts. Each Member reads movie titles and descriptions in their own language.
_Avoid_: user, player, participant

**Session Settings**:
The Region, Streaming Services, Kids Mode, and Shuffle chosen by the Host. Only movies that fit them are considered.

**Kids Mode**:
A yes/no setting. When it is on, only movies at or below a fixed age rating for the Region are allowed.

**Shuffle**:
A yes/no setting. When it is on, movies come up in random order. When it is off, the most popular come first.

**Movie Pool**:
The movies of a Session that are still open for voting. It is loaded in batches of 250.

**Approve**:
A Member's yes-vote on a movie. The movie is then offered to one other Member who hasn't voted on it yet, ahead of fresh movies.

**Decline**:
A Member's no-vote on a movie. It removes the movie from the Movie Pool for everyone (a veto).
_Avoid_: reject, skip

**Match**:
A movie that every Member has Approved. The Session ends there.

**Closest Result**:
The movie with the most Approves, counting Declined movies too. It is offered when the Movie Pool runs out without a Match.

**Excluded Movies**:
Movies a Member's device remembers they Declined or Matched in earlier Sessions (for 6 months). They are sent on Create or Join and kept out of the Movie Pool for everyone, without saying whose they were.

## Relationships

- A **Session** has one **Host** and one or more **Members**. The Host is also a Member.
- A **Session** is locked once the Host starts it, so nobody can join after voting begins.
- A **Session** ends with at most one **Match**.
- The **Movie Pool** has one order shared by the whole Session. Each Member gets the next movie that no other Member is currently voting on.
- An Approved movie goes to the next Member who asks for a movie and hasn't voted on it yet, ahead of fresh movies. If several are waiting, the oldest comes first.
