import SwiftUI

/// The main action (submit, Start, Approve): the accent colour.
struct PrimaryButtonStyle: ButtonStyle {
    @Environment(\.themeColors) private var colors
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        ActionLabel(configuration: configuration, background: colors.accent, foreground: ThemeColors.onAccent)
            .opacity(isEnabled ? 1 : 0.5)
    }
}

/// Every other button: dark with the screen's ink.
struct SecondaryButtonStyle: ButtonStyle {
    @Environment(\.themeColors) private var colors
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        ActionLabel(configuration: configuration, background: ThemeColors.secondary, foreground: colors.ink)
            .opacity(isEnabled ? 1 : 0.5)
    }
}

/// Quiet actions in the toolbar, such as Leave session.
struct HeaderActionStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.plex(Size.s1))
            .textCase(.uppercase)
            .foregroundStyle(ThemeColors.muted)
            .opacity(configuration.isPressed ? 0.6 : 1)
    }
}

private struct ActionLabel: View {
    let configuration: ButtonStyleConfiguration
    let background: Color
    let foreground: Color

    var body: some View {
        configuration.label
            .font(.plex(Size.s1))
            .textCase(.uppercase)
            .tracking(Size.s1 * 0.09)
            .frame(maxWidth: .infinity, minHeight: Size.l3)
            .padding(.horizontal, Size.s1)
            .foregroundStyle(foreground)
            .background(
                RoundedRectangle(cornerRadius: Radius.control, style: .continuous)
                    .fill(background)
                    .overlay(LinearGradient(colors: [.black.opacity(0.2), .white.opacity(0.2)], startPoint: .top, endPoint: .bottom)
                        .blendMode(.overlay)
                        .clipShape(RoundedRectangle(cornerRadius: Radius.control, style: .continuous)))
                    .shadow(color: .black.opacity(0.25), radius: 2, y: 2)
            )
            .scaleEffect(configuration.isPressed ? 0.98 : 1)
            .contentShape(Rectangle())
    }
}

extension ButtonStyle where Self == PrimaryButtonStyle {
    static var primary: PrimaryButtonStyle { PrimaryButtonStyle() }
}

extension ButtonStyle where Self == SecondaryButtonStyle {
    static var secondary: SecondaryButtonStyle { SecondaryButtonStyle() }
}

extension ButtonStyle where Self == HeaderActionStyle {
    static var headerAction: HeaderActionStyle { HeaderActionStyle() }
}

extension View {
    /// A quiet header action such as Leave session: on iOS 26 and later its
    /// own Liquid Glass button; before that muted text, as on the web.
    @ViewBuilder func headerAction() -> some View {
        if #available(iOS 26, *) {
            font(.plex(Size.s1))
                .textCase(.uppercase)
                .tracking(Size.s1 * 0.09)
                .foregroundStyle(ThemeColors.muted)
                .buttonStyle(.glass)
        } else {
            buttonStyle(.headerAction)
        }
    }
}

/// Which action a full-width button is: the main one, or any other.
enum ActionKind {
    case primary, secondary
}

extension View {
    /// A full-width action button. On iOS 26 and later it is a native Liquid
    /// Glass button (prominent and tinted with the accent for the main action);
    /// before that it is drawn like the web's buttons.
    func actionButton(_ kind: ActionKind) -> some View {
        modifier(ActionButton(kind: kind))
    }
}

private struct ActionButton: ViewModifier {
    let kind: ActionKind
    @Environment(\.themeColors) private var colors

    func body(content: Content) -> some View {
        if #available(iOS 26, *) {
            glass(content
                .font(.plex(Size.s1))
                .textCase(.uppercase)
                .tracking(Size.s1 * 0.09)
                .buttonSizing(.flexible)
                .frame(maxWidth: .infinity)
                .controlSize(.large)
                .buttonBorderShape(.capsule))
        } else {
            switch kind {
            case .primary: content.buttonStyle(.primary)
            case .secondary: content.buttonStyle(.secondary)
            }
        }
    }

    @available(iOS 26, *)
    @ViewBuilder private func glass(_ content: some View) -> some View {
        switch kind {
        case .primary:
            content
                .buttonStyle(.glassProminent)
                .tint(colors.accent)
                .foregroundStyle(ThemeColors.onAccent)
        case .secondary:
            content
                .buttonStyle(.glass)
                .foregroundStyle(colors.ink)
        }
    }
}
