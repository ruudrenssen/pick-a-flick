import SwiftUI

/// The 4-letter code entry used to join a Session.
struct JoinForm: View {
    let onJoin: (String) -> Void
    @State private var code = ""
    @Environment(LanguageStore.self) private var language
    @Environment(\.themeColors) private var colors

    private var valid: Bool { code.count == 4 && code.allSatisfy { $0.isASCII && $0.isLetter } }

    var body: some View {
        // Stacked and centred, the code over the button, as on the web.
        VStack(spacing: Size.s2) {
            FieldCard(label: language.labels.t("home.join.code"), alignment: .center) {
                TextField("____", text: $code)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                    .font(.plexMono(Size.l3))
                    .multilineTextAlignment(.center)
                    .onChange(of: code) { _, new in code = String(new.filter { $0.isLetter }.prefix(4)).uppercased() }
                    .submitLabel(.join)
                    .onSubmit { if valid { onJoin(code) } }
                    .accessibilityIdentifier("join.code")
            }
            Button(language.labels.t("home.join.submit")) { onJoin(code) }
                .actionButton(.primary)
                .disabled(!valid)
                .accessibilityIdentifier("join.submit")
        }
        .frame(width: 138)
        .frame(maxWidth: .infinity)
    }
}
