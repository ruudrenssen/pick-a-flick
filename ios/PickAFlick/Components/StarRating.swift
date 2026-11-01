import SwiftUI

/// Stars for a 0–10 rating, as on the web.
func stars(_ value: Double) -> String {
    switch value {
    case 8.5...: "★★★★★"
    case 7.25...: "★★★★"
    case 5.5...: "★★★"
    case 3.5...: "★★"
    default: "★"
    }
}

struct StarRating: View {
    let value: Double
    @Environment(LanguageStore.self) private var language

    var body: some View {
        Text(stars(value))
            .font(.system(size: Size.s2))
            .tracking(Size.s2 * 0.35)
            .accessibilityLabel(language.labels.t("movie.rating", ["rating": value.formatted(.number.precision(.fractionLength(1)))]))
    }
}
