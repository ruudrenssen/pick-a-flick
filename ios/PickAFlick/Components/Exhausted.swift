import SwiftUI

/// The pool ran out: the Host can load more movies, and the closest call is offered.
struct Exhausted: View {
    let model: SessionModel
    let session: SessionView
    @Environment(LanguageStore.self) private var language

    var body: some View {
        let t = language.labels
        ScreenCard(theme: .nomatch) {
            Title(.nomatch, label: t.t("exhausted.title"))
            Text(t.t("exhausted.intro"))
                .font(.plex(Size.base))
                .multilineTextAlignment(.center)
            if session.you.isHost {
                if session.canLoadMore {
                    Button(t.t("exhausted.loadMore")) { Task { await model.loadMore() } }
                        .actionButton(.primary)
                        .accessibilityIdentifier("exhausted.loadMore")
                } else {
                    Text(t.t("exhausted.noMore")).font(.plex(Size.base))
                }
            } else if session.canLoadMore {
                Text(t.t("exhausted.waitingForHost")).font(.plex(Size.base))
            }
            Button(t.t("exhausted.closest")) { Task { await model.showClosest() } }
                .actionButton(.secondary)
                .accessibilityIdentifier("exhausted.closest")
            if let closest = model.closest {
                Text(t.t("closest.title"))
                    .font(.plex(Size.l1, weight: .medium))
                    .accessibilityAddTraits(.isHeader)
                    .padding(.top, Size.base)
                if let movie = closest.movie {
                    Text(t.t("closest.approvals", ["approvals": String(closest.approvals), "members": String(closest.members)]))
                        .font(.plex(Size.base))
                    MovieCard(movie: movie)
                } else {
                    Text(t.t("closest.none")).font(.plex(Size.base))
                }
            }
            if let error = model.error { ErrorMessage(error: error) }
        }
        .disabled(model.busy)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("screen.exhausted")
    }
}
