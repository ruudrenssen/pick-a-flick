import Foundation
import Observation

/// One open Session, as this member sees it: the Swift counterpart of
/// web/src/components/Session.tsx. It follows the event stream (any event
/// means "refresh"), and runs every action so that a lost token shows the
/// Unauthorized screen, an expired Session goes Home, and other errors show as a Notice.
@MainActor @Observable
final class SessionModel {
    /// Counts actions, so a refresh that started before one can't overwrite its newer result.
    @ObservationIgnored private var actions = 0

    /// Where the screen should go instead of showing this Session.
    enum Exit: Equatable {
        case join, home
    }

    let code: String
    private(set) var session: SessionView?
    private(set) var turn: Turn?
    private(set) var closest: Closest?
    /// An action is in flight; further actions are ignored until it ends.
    private(set) var busy = false
    var error: APIError?
    private(set) var exit: Exit?

    @ObservationIgnored private let api: SessionAPI
    @ObservationIgnored private let tokens: TokenStore
    @ObservationIgnored private let makeEvents: (URL) -> EventStream

    init(code: String, api: SessionAPI, tokens: TokenStore, events: @escaping (URL) -> EventStream = { EventStream(url: $0) }) {
        self.code = code
        self.api = api
        self.tokens = tokens
        makeEvents = events
    }

    /// Follows the event stream until the calling task is cancelled, refreshing
    /// on connect and on every event. The view runs this in `.task`, so leaving
    /// the screen or going to the background (scene phase) stops it.
    func follow() async {
        guard let token = tokens.token(for: code) else {
            exit = .join
            return
        }
        // At once, so a stale token, an ended Session or no network shows
        // without waiting for the stream.
        await refresh()
        for await _ in makeEvents(api.eventsURL(code: code, token: token)).events() {
            if exit != nil { break }
            await refresh()
        }
    }

    func refresh() async {
        guard exit == nil else { return }
        let started = actions
        await handle {
            let latest = try await api.session(code: code)
            let current = latest.status == .voting ? try await api.current(code: code) : nil
            // An action ran meanwhile and set newer state: this answer is stale.
            guard started == actions, !busy else { return }
            session = latest
            turn = current
        }
    }

    /// Votes on `movieId`, the movie the member saw, and only while it is still the current one.
    func vote(movieId: Int, approve: Bool) async {
        guard turn?.movie?.id == movieId else { return }
        await act {
            turn = try await api.vote(code: code, movieId: movieId, approve: approve)
            session = try await api.session(code: code)
        }
        // The server had moved on (a stale screen): show what is current instead.
        if error == .conflict {
            error = nil
            await refresh()
        }
    }

    func start() async {
        await act {
            session = try await api.start(code: code)
            turn = try await api.current(code: code)
        }
    }

    func loadMore() async {
        await act {
            session = try await api.loadMore(code: code)
            turn = try await api.current(code: code)
        }
    }

    func showClosest() async {
        await act { closest = try await api.closest(code: code) }
    }

    func leave() async {
        await act {
            try await api.leave(code: code)
            tokens.remove(for: code)
            exit = .home
        }
    }

    /// The member's language changed: movie texts in later responses follow it.
    func setLanguage(_ language: String) async {
        await handle {
            _ = try await api.setLanguage(code: code, language: language)
        }
        await refresh()
    }

    /// A user action: one at a time, so a fast swipe and a tap can't both vote.
    private func act(_ body: () async throws -> Void) async {
        guard !busy else { return }
        busy = true
        actions += 1
        defer { busy = false }
        await handle(body)
    }

    private func handle(_ body: () async throws -> Void) async {
        do {
            try await body()
            error = nil
        } catch let failure {
            // Once leaving (or lost), later answers don't change where the screen goes.
            guard exit == nil else { return }
            switch APIError(failure) {
            case .unauthorized:
                tokens.remove(for: code)
                exit = .join
            case .notFound:
                tokens.remove(for: code)
                exit = .home
            case let other:
                error = other
            }
        }
    }
}

/// What leaving does to you and, when you are the Host, to the Session.
func leaveText(_ view: SessionView, labels: Labels) -> String {
    let others = view.members.filter { $0.id != view.you.id }
    let lobby = view.status == .lobby
    // Alone, leaving ends the Session for good.
    guard let next = others.first else { return labels.t("leave.introLast") }
    // The Host role passes to the longest-present Member, first in join order.
    if view.you.isHost {
        return labels.t(lobby ? "leave.introHost" : "leave.introLockedHost", ["name": next.nickname])
    }
    return labels.t(lobby ? "leave.intro" : "leave.introLocked")
}
