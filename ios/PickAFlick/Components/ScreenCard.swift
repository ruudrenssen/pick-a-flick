import SwiftUI

/// Every screen's card: the theme's artwork fills it, as `main` does on the
/// web. Vote and Match pass their own `background` (the movie poster) and
/// `colors`; only that poster fades into the screen colour at the bottom.
///
/// As on the web, the content fills at least the card's height (a `Spacer`
/// in it pushes what follows down to the bottom), and `bottom`, the screen's
/// main action, is pinned to the bottom of the card.
struct ScreenCard<Content: View, Bottom: View>: View {
    let theme: ScreenTheme
    var colors: ThemeColors?
    var background: AnyView?
    /// Hides `bottom` while the keyboard is up, for a screen whose pinned action
    /// is not the one being typed for (Home: Create while entering a code).
    var hidesBottomWhileTyping = false
    @ViewBuilder var content: Content
    @ViewBuilder var bottom: Bottom

    private var resolved: ThemeColors { colors ?? ThemeColors(theme) }
    @State private var keyboard = false

    var body: some View {
        VStack(spacing: Size.s5) {
            GeometryReader { geo in
                ScrollView {
                    FillHeight(minHeight: geo.size.height) {
                        VStack(spacing: Size.s5) {
                            content
                        }
                        .padding([.horizontal, .top], Size.s5)
                        .frame(maxWidth: .infinity)
                    }
                }
                .scrollBounceBehavior(.basedOnSize)
                // Home: when the keyboard shrinks the card, keep its end (the
                // code field and Join) in view rather than its top.
                .defaultScrollAnchor(hidesBottomWhileTyping ? .bottom : nil)
                // Dragging the form puts the keyboard away, as Return does.
                .scrollDismissesKeyboard(.interactively)
            }
            // Stays above the keyboard, as iOS forms do; the form scrolls above it.
            if !(hidesBottomWhileTyping && keyboard) {
                bottom
                    .padding(.horizontal, Size.s5)
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in keyboard = true }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in keyboard = false }
        .padding(.bottom, Size.s5)
        .background(alignment: .top) {
            ZStack(alignment: .top) {
                resolved.screen
                if let background {
                    background
                    LinearGradient(stops: [.init(color: .clear, location: 0.35), .init(color: resolved.screen, location: 1)],
                                   startPoint: .top, endPoint: .bottom)
                } else if UIImage(named: "art-\(theme.rawValue)") != nil {
                    Image("art-\(theme.rawValue)")
                        .resizable()
                        .scaledToFill()
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                        .clipped()
                        .accessibilityHidden(true)
                }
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

extension ScreenCard where Bottom == EmptyView {
    init(theme: ScreenTheme, colors: ThemeColors? = nil, background: AnyView? = nil, @ViewBuilder content: () -> Content) {
        self.init(theme: theme, colors: colors, background: background, content: content) { EmptyView() }
    }
}

/// Gives its content at least `minHeight`, offering it the full height so a
/// `Spacer` inside grows: inside a ScrollView, `.frame(minHeight:)` alone
/// leaves the content at its ideal height.
private struct FillHeight: Layout {
    let minHeight: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let ideal = subviews.first?.sizeThatFits(ProposedViewSize(width: proposal.width, height: nil)) ?? .zero
        return CGSize(width: proposal.width ?? ideal.width, height: max(ideal.height, minHeight))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        subviews.first?.place(at: bounds.origin, proposal: ProposedViewSize(width: bounds.width, height: bounds.height))
    }
}
