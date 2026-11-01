import SwiftUI

/// The streaming-service picker for a region: logos to tick, the first
/// twelve until "show all" is tapped.
struct Services: View {
    static let collapsedCount = 12

    let services: [Provider]
    @Binding var selected: Set<Int>
    @State private var showAll = false
    @Environment(LanguageStore.self) private var language
    @Environment(\.themeColors) private var colors

    var body: some View {
        let t = language.labels
        FieldCard(label: t.t("create.services")) {
            if services.isEmpty {
                Text(t.t("create.services.empty")).font(.plex(Size.s1))
            } else {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 72), spacing: Size.s3)], spacing: Size.s3) {
                    ForEach(showAll ? services : Array(services.prefix(Self.collapsedCount)), id: \.id) { service in
                        tile(service)
                    }
                }
                if services.count > Self.collapsedCount {
                    Button(showAll ? t.t("create.services.showLess") : t.t("create.services.showAll")) { showAll.toggle() }
                        .actionButton(.secondary)
                }
            }
        }
    }

    private func tile(_ service: Provider) -> some View {
        let on = selected.contains(service.id)
        return Button {
            if on { selected.remove(service.id) } else { selected.insert(service.id) }
        } label: {
            VStack(spacing: Size.s5) {
                AsyncImage(url: service.logoUrl.flatMap(URL.init(string:))) { image in
                    image.resizable().scaledToFit()
                } placeholder: {
                    RoundedRectangle(cornerRadius: Radius.thumb).fill(ThemeColors.secondary)
                }
                .frame(width: 48, height: 48)
                .clipShape(RoundedRectangle(cornerRadius: Radius.thumb, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: Radius.thumb, style: .continuous)
                    .stroke(on ? colors.accent : .clear, lineWidth: 3))
                Text(service.name)
                    .font(.plex(Size.s3))
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
            }
            .opacity(on ? 1 : 0.6)
            .modifier(ServiceGlass(on: on, accent: colors.accent))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(service.name)
        .accessibilityAddTraits(on ? [.isSelected, .isButton] : .isButton)
        .accessibilityIdentifier("service.\(service.id)")
    }
}

/// On iOS 26 and later a service is a Liquid Glass toggle, tinted with the accent while on.
private struct ServiceGlass: ViewModifier {
    let on: Bool
    let accent: Color

    func body(content: Content) -> some View {
        if #available(iOS 26, *) {
            content
                .padding(Size.s3)
                .frame(maxWidth: .infinity)
                .glassEffect(on ? .regular.tint(accent.opacity(0.35)).interactive() : .regular.interactive(),
                             in: .rect(cornerRadius: Radius.toggle))
        } else {
            content
        }
    }
}
