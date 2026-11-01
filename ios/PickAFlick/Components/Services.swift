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
                        .buttonStyle(.secondary)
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
        }
        .buttonStyle(.plain)
        .accessibilityLabel(service.name)
        .accessibilityAddTraits(on ? [.isSelected, .isButton] : .isButton)
        .accessibilityIdentifier("service.\(service.id)")
    }
}
