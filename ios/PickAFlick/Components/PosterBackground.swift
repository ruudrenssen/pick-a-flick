import SwiftUI

/// A movie poster as a screen's artwork: covered in the screen colour until
/// `ready`, then fading in under a veil (40% in the middle, 80% at the edges)
/// so the text on it reads. With Reduce Motion it appears without the fade.
struct PosterBackground: View {
    let poster: UIImage?
    let ready: Bool
    @Environment(\.themeColors) private var colors
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            if let poster {
                Image(uiImage: poster)
                    .resizable()
                    .scaledToFill()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .clipped()
            }
            RadialGradient(colors: [colors.screen.opacity(0.4), colors.screen.opacity(0.8)],
                           center: .center, startRadius: 0, endRadius: 500)
            colors.screen
                .opacity(ready ? 0 : 1)
                .animation(reduceMotion ? nil : .easeOut(duration: Motion.fade), value: ready)
        }
        .accessibilityHidden(true)
    }
}
