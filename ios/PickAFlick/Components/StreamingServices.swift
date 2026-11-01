import SwiftUI

/// The Session's streaming services the movie is on, as logos, or names where
/// TMDB has no logo, headed "It's a match! Watch it on". With none there is no
/// heading at all.
struct StreamingServices: View {
    let services: [Service]
    @Environment(LanguageStore.self) private var language

    var body: some View {
        if !services.isEmpty {
            let t = language.labels
            // Set like the cast heading, with the logos centred below it.
            VStack(spacing: Size.s2) {
                Text("\(t.t("match.title")) \(t.t("match.watchOn"))")
                    .font(.plex(Size.s2, weight: .medium))
                    .textCase(.uppercase)
                    .tracking(Size.s2 * 0.05)
                    .multilineTextAlignment(.center)
                    .accessibilityAddTraits(.isHeader)
                    .accessibilityIdentifier("match.watchOn")
                FlowLayout(spacing: Size.s2) {
                    ForEach(services, id: \.id) { service in
                        RemoteImage(service.logoUrl) { $0.resizable().scaledToFit() } placeholder: {
                            Text(service.name).font(.plex(Size.base))
                        }
                        .frame(width: service.logoUrl == nil ? nil : Size.l3, height: Size.l3)
                        .clipShape(RoundedRectangle(cornerRadius: Radius.thumb, style: .continuous))
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(service.name)
                    }
                }
            }
            .padding(.horizontal, Size.s1)
        }
    }
}
