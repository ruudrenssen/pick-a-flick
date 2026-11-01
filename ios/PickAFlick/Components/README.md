# Components

Views shared by the screens, one per file, named after their web counterparts in `web/src/components/`.

- `ScreenCard.swift`: every screen's card, artwork on top fading into the screen colour; Vote and Match pass the poster instead.
- `Title.swift`: a screen's title lettering, or the translated text outside English.
- `Buttons.swift`: the primary, secondary and toolbar button styles.
- `FieldCard.swift`: a labelled field, and `ToggleCard` for a single switch.
- `Notice.swift`: error (red) and warning (amber) messages, and `ErrorMessage` for unexpected errors.
- `JoinForm.swift`: the four-letter code entry.
- `SessionCode.swift`: the Session code, large and centred, with the Lobby's invite link below it.
- `Lobby.swift`: who's here, the code with the share sheet, and Start for the Host.
- `MemberList.swift`: the Members' nicknames, collapsing past six.
- `FlowLayout.swift`: centred rows that wrap, for names and facts.
- `LeaveButton.swift`: Leave session in the toolbar, with a dialog saying what leaving does.
- `Services.swift`: the streaming-service picker.
- `LanguagePicker.swift`: the language menu in the toolbar.
- `FlagEmoji.swift`: the flag for a region code.
- `Voting.swift`: the movie to vote on, with the poster as artwork, the facts on top and Decline/Approve below; or the waiting message.
- `SwipeCard.swift` and `SwipeDecision.swift`: swipe right to approve, left to decline. Past a third of the width the card tints and ticks a haptic once; VoiceOver gets Approve and Decline as actions; Reduce Motion fades instead of flying.
- `MovieCard.swift`: rating, title (logo or text), genres, overview and credits.
- `Facts.swift`: release year, country, original language and certification, values only.
- `CreditsSection.swift`: the web's `Credits` (named so it doesn't clash with the `Credits` model): crew and the cast row.
- `StarRating.swift`: stars for TMDB's 0–10 rating.
- `RemoteImage.swift`: posters, logos and photos through one cached `ImageLoader`.
- `MovieArt.swift`: loads a movie's poster and logo colours together, and says when both are ready.
- `PosterBackground.swift`: the poster under a veil in the screen colour, faded in once ready.
- `Matched.swift`: the Match, with a success haptic and a short reveal; `MovieScreen` is Vote's and Match's card in the logo's colours.
- `StreamingServices.swift`: "It's a match! Watch it on" and the Host's services the movie is on; nothing at all when there are none.
- `Exhausted.swift`: out of movies: load more (Host), or see the closest call.
- `ErrorScreen.swift`: Unauthorized (and Not found) with its own artwork and lettering, and the way back home.
