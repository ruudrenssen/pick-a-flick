import SwiftUI

/// Leave session, in the toolbar: asks first, saying what leaving does.
struct LeaveButton: View {
    let model: SessionModel
    @State private var asking = false
    @Environment(LanguageStore.self) private var language

    var body: some View {
        let t = language.labels
        Button(t.t("session.leave")) { asking = true }
            .buttonStyle(.headerAction)
            .accessibilityIdentifier("session.leave")
            .alert(t.t("leave.title"), isPresented: $asking) {
                Button(t.t("leave.stay"), role: .cancel) {}
                Button(t.t("leave.confirm"), role: .destructive) { Task { await model.leave() } }
            } message: {
                if let session = model.session {
                    Text(leaveText(session, labels: t))
                }
            }
    }
}
