import SwiftUI

/// A field card: a label over its control on a sunken background, as
/// labelled inputs and fieldsets look on the web.
struct FieldCard<Content: View>: View {
    var label: String?
    /// Leading, as most fields are; the join code is centred.
    var alignment: HorizontalAlignment = .leading
    @ViewBuilder var content: Content
    @Environment(\.themeColors) private var colors

    var body: some View {
        VStack(alignment: alignment, spacing: Size.s5) {
            if let label {
                Text(label)
                    .font(.plex(Size.s1, weight: .medium))
                    .textCase(alignment == .center ? .uppercase : nil)
                    .foregroundStyle(colors.inkLabel)
            }
            content
                .font(.plex(Size.base))
                .foregroundStyle(colors.ink)
        }
        .frame(maxWidth: .infinity, alignment: Alignment(horizontal: alignment, vertical: .center))
        .padding(Radius.toggle)
        .background(colors.field, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
    }
}

/// A toggle on its own, such as Kids Mode or Shuffle: a one-line field card.
struct ToggleCard: View {
    let label: String
    @Binding var isOn: Bool
    @Environment(\.themeColors) private var colors

    var body: some View {
        Toggle(label, isOn: $isOn)
            .font(.plex(Size.s1))
            .tint(colors.accent)
            .frame(minHeight: Size.l4)
            .padding(.horizontal, Size.s1)
            .background(colors.field, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
    }
}
