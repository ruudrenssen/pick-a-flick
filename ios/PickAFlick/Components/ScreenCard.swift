import SwiftUI

/// Every screen's card: the theme's artwork fills the top and fades into the
/// screen colour behind the controls, as `main` does on the web. Vote and
/// Match pass their own `background` (the movie poster) and `colors`.
struct ScreenCard<Content: View>: View {
    let theme: ScreenTheme
    var colors: ThemeColors?
    var background: AnyView?
    @ViewBuilder var content: Content

    private var resolved: ThemeColors { colors ?? ThemeColors(theme) }

    var body: some View {
        ScrollView {
            VStack(spacing: Size.s5) {
                content
            }
            .padding(Size.s5)
            .frame(maxWidth: .infinity)
        }
        .scrollBounceBehavior(.basedOnSize)
        // Dragging the form puts the keyboard away, as Return does.
        .scrollDismissesKeyboard(.interactively)
        .background(alignment: .top) {
            ZStack(alignment: .top) {
                resolved.screen
                if let background {
                    background
                } else if UIImage(named: "art-\(theme.rawValue)") != nil {
                    Image("art-\(theme.rawValue)")
                        .resizable()
                        .scaledToFill()
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                        .clipped()
                        .accessibilityHidden(true)
                }
                LinearGradient(stops: [.init(color: .clear, location: 0.35), .init(color: resolved.screen, location: 1)],
                               startPoint: .top, endPoint: .bottom)
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
        .padding(.horizontal, Size.s1)
        .padding(.bottom, Size.s1)
        .background(resolved.page.ignoresSafeArea())
        .foregroundStyle(resolved.ink)
        .tint(resolved.accent)
        .environment(\.themeColors, resolved)
    }
}
