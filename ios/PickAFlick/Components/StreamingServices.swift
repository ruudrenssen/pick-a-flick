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
            VStack(spacing: Size.s1) {
                Text("\(t.t("match.title")) \(t.t("match.watchOn"))")
                    .font(.plex(Size.l1, weight: .medium))
                    .multilineTextAlignment(.center)
                    .accessibilityAddTraits(.isHeader)
                    .accessibilityIdentifier("match.watchOn")
                FlowLayout(spacing: Size.s2) {
                    ForEach(services, id: \.id) { service in
                        RemoteImage(service.logoUrl) { $0.resizable().scaledToFit() } placeholder: {
                            Text(service.name).font(.plex(Size.s1))
                        }
                        .frame(width: service.logoUrl == nil ? nil : 48, height: 48)
                        .clipShape(RoundedRectangle(cornerRadius: Radius.thumb, style: .continuous))
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(service.name)
                    }
                }
            }
            .padding(.vertical, Size.s1)
        }
    }
}
