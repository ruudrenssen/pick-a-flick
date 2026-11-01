import SwiftUI

/// A card to swipe: right approves, left declines. Past a third of its width
/// it tints and ticks once; letting go there flies it off and votes, letting
/// go before springs it back. The Decline and Approve buttons send the same
/// fling through `command`. With Reduce Motion the card fades instead.
struct SwipeCard<Content: View>: View {
    let enabled: Bool
    /// Set by the buttons: true approves, false declines. The card clears it.
    @Binding var command: Bool?
    let onDecide: (Bool) async -> Void
    @ViewBuilder var content: Content

    @State private var offset: CGFloat = 0
    @State private var width: CGFloat = 0
    @State private var gone = false
    @State private var ticks = 0
    /// True while a finger is down; the system resets it when it cancels the drag.
    @GestureState private var dragging = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(LanguageStore.self) private var language

    static var approveTint: Color { RGB(hex: 0x2E9E5B).color }
    static var declineTint: Color { Palette.errorBg.color }

    private var outcome: SwipeDecision.Outcome { SwipeDecision.outcome(offset: offset, width: width) }

    var body: some View {
        let t = language.labels
        content
            .overlay {
                RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
                    .fill(outcome == .approve ? Self.approveTint : outcome == .decline ? Self.declineTint : .clear)
                    .opacity(0.35)
                    .padding(.horizontal, Size.s1)
                    .padding(.bottom, Size.s1)
                    .allowsHitTesting(false)
            }
            .offset(x: reduceMotion ? 0 : offset)
            .rotationEffect(.degrees(reduceMotion || width == 0 ? 0 : offset / width * 8), anchor: .bottom)
            .opacity(gone && reduceMotion ? 0 : 1)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
            .simultaneousGesture(drag)
            .sensoryFeedback(.impact(weight: .light), trigger: ticks)
            // A drag the system cancelled (no onEnded) leaves the card where it
            // was; put it back, after any onEnded of the same moment has run.
            .onChange(of: dragging) { _, now in
                if !now { Task { @MainActor in springBack() } }
            }
            .onChange(of: command) { _, approve in
                guard let approve else { return }
                command = nil
                fling(approve)
            }
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("vote.card")
            .accessibilityAction(named: t.t("vote.approve")) { fling(true) }
            .accessibilityAction(named: t.t("vote.decline")) { fling(false) }
    }

    private var drag: some Gesture {
        DragGesture(minimumDistance: 20)
            .updating($dragging) { _, state, _ in state = true }
            .onChanged { value in
                guard enabled, !gone else { return }
                // Leave mostly vertical drags to the scroll view.
                guard offset != 0 || abs(value.translation.width) > abs(value.translation.height) else { return }
                let next = value.translation.width
                if SwipeDecision.crossed(from: offset, to: next, width: width) { ticks += 1 }
                offset = next
            }
            .onEnded { _ in
                guard enabled, !gone else { return springBack() }
                switch outcome {
                case .approve: fling(true)
                case .decline: fling(false)
                case .none: springBack()
                }
            }
    }

    private func springBack() {
        guard !gone, offset != 0 else { return }
        withAnimation(.spring(duration: 0.3)) { offset = 0 }
    }

    private func fling(_ approve: Bool) {
        guard enabled, !gone else { return }
        withAnimation(.easeIn(duration: 0.25)) {
            // Inside the animation, so Reduce Motion fades the card out.
            gone = true
            offset = reduceMotion ? 0 : (approve ? 1 : -1) * max(width, 400) * 1.5
        } completion: {
            Task {
                await onDecide(approve)
                // Still here (the vote failed, or no new movie yet): come back.
                withAnimation(.spring(duration: 0.3)) {
                    offset = 0
                    gone = false
                }
            }
        }
    }
}
