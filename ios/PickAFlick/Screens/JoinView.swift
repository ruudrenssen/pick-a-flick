import SwiftUI

/// Joining a Session by its code: the newcomer picks a nickname.
struct JoinView: View {
    let code: String
    let onJoined: () -> Void
    @Environment(AppModel.self) private var app
    @Environment(LanguageStore.self) private var language
    @State private var nickname = ""
    @State private var busy = false
    @State private var error: APIError?

    var body: some View {
        let t = language.labels
        ScreenCard(theme: .join) {
            Title(.join, label: t.t("join.title"))
            // The artwork shows between the title and the code, as on the web.
            Spacer(minLength: Size.l5)
            SessionCode(code: code)
            FieldCard(label: t.t("join.nickname")) {
                TextField("", text: $nickname)
                    .onChange(of: nickname) { _, new in if new.count > 24 { nickname = String(new.prefix(24)) } }
                    .submitLabel(.join)
                    .onSubmit { Task { await submit() } }
                    .accessibilityIdentifier("join.nickname")
            }
            // A missing Session is an error; one that has already started is a warning.
            switch error {
            case .notFound?: Notice(kind: .error, text: t.t("join.notFound", ["code": code]))
            case .conflict?: Notice(kind: .warning, text: t.t("join.started"))
            case let other?: ErrorMessage(error: other)
            case nil: EmptyView()
            }
        } bottom: {
            Button(busy ? t.t("common.loading") : t.t("join.submit")) { Task { await submit() } }
                .actionButton(.primary)
                .disabled(busy || nickname.trimmingCharacters(in: .whitespaces).isEmpty)
                .accessibilityIdentifier("join.join")
        }
        .navigationBarBackButtonHidden()
        .appToolbar {
            Button(t.t("session.leave")) { app.goHome() }
                .headerAction()
                .accessibilityIdentifier("session.leave")
        }
    }

    private func submit() async {
        guard !busy, !nickname.trimmingCharacters(in: .whitespaces).isEmpty else { return }
        busy = true
        error = nil
        do {
            let joined = try await app.api().join(code: code, nickname: nickname.trimmingCharacters(in: .whitespaces), language: language.language)
            app.tokens.save(joined.token, for: code)
            onJoined()
        } catch {
            self.error = APIError(error)
            busy = false
        }
    }
}
