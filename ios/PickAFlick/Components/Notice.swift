import SwiftUI

/// A message in a box coloured by its kind: red for an error, amber for a warning.
struct Notice: View {
    enum Kind { case error, warning }

    let kind: Kind
    let text: String

    var body: some View {
        Text(text)
            .font(.plex(Size.s1))
            .foregroundStyle(kind == .error ? Palette.errorInk.color : Palette.warningInk.color)
            .frame(maxWidth: .infinity, minHeight: Size.l3, alignment: .leading)
            .padding(.horizontal, Size.s1)
            .background(kind == .error ? Palette.errorBg.color : Palette.warningBg.color,
                        in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
            .accessibilityAddTraits(.isStaticText)
            .accessibilityIdentifier("notice.\(kind == .error ? "error" : "warning")")
    }
}

/// An unexpected error, as "Something went wrong: …".
struct ErrorMessage: View {
    let error: APIError
    @Environment(LanguageStore.self) private var language

    var body: some View {
        Notice(kind: .error, text: language.labels.t("common.error", ["message": error.message]))
    }
}

extension APIError {
    var message: String {
        switch self {
        case .notFound: "not found"
        case .conflict: "conflict"
        case .unauthorized: "unauthorized"
        case .timeout: "timeout"
        case .other(let text): text
        }
    }
}
