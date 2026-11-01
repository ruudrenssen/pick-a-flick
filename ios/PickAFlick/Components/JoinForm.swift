import SwiftUI

/// The 4-letter code entry used to join a Session.
struct JoinForm: View {
    let onJoin: (String) -> Void
    @State private var code = ""
    @Environment(LanguageStore.self) private var language
    @Environment(\.themeColors) private var colors

    private var valid: Bool { code.count == 4 && code.allSatisfy { $0.isASCII && $0.isLetter } }

    var body: some View {
        HStack(spacing: Size.s2) {
            FieldCard(label: language.labels.t("home.join.code")) {
                TextField("____", text: $code)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                    .font(.plex(Size.l2, weight: .medium))
                    .onChange(of: code) { _, new in code = String(new.filter { $0.isLetter }.prefix(4)).uppercased() }
                    .submitLabel(.join)
                    .onSubmit { if valid { onJoin(code) } }
                    .accessibilityIdentifier("join.code")
            }
            .frame(maxWidth: 160)
            Button(language.labels.t("home.join.submit")) { onJoin(code) }
                .actionButton(.primary)
                .frame(maxWidth: 140)
                .disabled(!valid)
                .accessibilityIdentifier("join.submit")
        }
        .frame(maxWidth: .infinity)
    }
}
