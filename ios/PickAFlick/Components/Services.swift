import SwiftUI

/// The streaming-service picker for a region: logos to tick in one row that
/// scrolls sideways, the first twelve until "show all" is tapped, as on the web.
struct Services: View {
    static let collapsedCount = 12
    static let tile: CGFloat = 60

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
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(alignment: .top, spacing: Size.s2) {
                        ForEach(showAll ? services : Array(services.prefix(Self.collapsedCount)), id: \.id) { service in
                            tile(service)
                        }
                        if services.count > Self.collapsedCount {
                            Button(showAll ? t.t("create.services.showLess") : t.t("create.services.showAll")) { showAll.toggle() }
                                .font(.plex(Size.s1))
                                .foregroundStyle(colors.ink)
                                .frame(minHeight: Self.tile)
                        }
                    }
                    .padding(.vertical, 2)
                    .padding(.horizontal, Radius.toggle)
                }
                .padding(.horizontal, -Radius.toggle)
            }
        }
    }

    private func tile(_ service: Provider) -> some View {
        let on = selected.contains(service.id)
        return Button {
            if on { selected.remove(service.id) } else { selected.insert(service.id) }
        } label: {
            VStack(spacing: Size.s2) {
                RemoteImage(service.logoUrl) { $0.resizable().scaledToFit() } placeholder: {
                    Text(service.name)
                        .font(.plex(Size.s1, weight: .medium))
                        .lineLimit(2)
                        .minimumScaleFactor(0.7)
                        .multilineTextAlignment(.center)
                }
                .frame(width: Self.tile, height: Self.tile)
                .clipShape(RoundedRectangle(cornerRadius: Radius.thumb, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: Radius.thumb, style: .continuous)
                    .stroke(on ? colors.ink : .clear, lineWidth: 2))
                if service.logoUrl != nil {
                    Text(service.name)
                        .font(.plex(Size.s2, weight: .light))
                        .lineLimit(1)
                        .truncationMode(.tail)
                }
            }
            .frame(width: Self.tile)
            // Unticked services are grey, as on the web.
            .grayscale(on ? 0 : 1)
            .opacity(on ? 1 : 0.7)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(service.name)
        .accessibilityAddTraits(on ? [.isSelected, .isButton] : .isButton)
        .accessibilityIdentifier("service.\(service.id)")
    }
}
