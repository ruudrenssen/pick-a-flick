import Foundation
import Observation

/// One open Session, as this member sees it: the Swift counterpart of
/// web/src/components/Session.tsx. It follows the event stream (any event
/// means "refresh"), and runs every action so that a lost token goes back to
/// Join, an expired Session goes Home, and other errors show as a Notice.
@MainActor @Observable
final class SessionModel {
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
        for await _ in makeEvents(api.eventsURL(code: code, token: token)).events() {
            await refresh()
            if exit != nil { break }
        }
    }

    func refresh() async {
        await handle {
            let latest = try await api.session(code: code)
            session = latest
            turn = latest.status == .voting ? try await api.current(code: code) : nil
        }
    }

    func vote(approve: Bool) async {
        guard let movie = turn?.movie else { return }
        await act {
            turn = try await api.vote(code: code, movieId: movie.id, approve: approve)
            session = try await api.session(code: code)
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
        defer { busy = false }
        await handle(body)
    }

    private func handle(_ body: () async throws -> Void) async {
        do {
            try await body()
            error = nil
        } catch let failure {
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
