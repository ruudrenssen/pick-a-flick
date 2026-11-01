import SwiftUI

/// The Members by nickname, centred; with 7 or more, the first 5 and a count
/// of the rest ("and 1 more" would take the same room as the name).
struct MemberList: View {
    static let maxVisible = 5
    static let minHidden = 2

    let members: [Member]
    let you: String
    @Environment(LanguageStore.self) private var language
    @Environment(\.themeColors) private var colors

    static func split(_ members: [Member]) -> (visible: [Member], hidden: Int) {
        let hidden = members.count - maxVisible
        return hidden >= minHidden ? (Array(members.prefix(maxVisible)), hidden) : (members, 0)
    }

    var body: some View {
        let t = language.labels
        let (visible, hidden) = Self.split(members)
        FlowLayout(spacing: Size.s3) {
            ForEach(visible) { member in
                Text(member.nickname)
                    .font(.plex(Size.s2, weight: member.id == you ? .medium : .thin))
                    .foregroundStyle(member.id == you ? colors.accent : colors.ink)
                    .underline(member.isHost)
                    .lineLimit(1)
                    .truncationMode(.tail)
                    .frame(maxWidth: 200)
                    .accessibilityLabel([member.nickname,
                                         member.isHost ? t.t("session.host") : nil,
                                         member.id == you ? t.t("session.you") : nil].compactMap { $0 }.joined(separator: " "))
                    .accessibilityIdentifier("member")
            }
            if hidden > 0 {
                Text(t.t("session.moreMembers", ["count": String(hidden)]))
            }
        }
        .font(.plex(Size.s2, weight: .thin))
        .textCase(.uppercase)
        .tracking(Size.s2 * 0.1)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(t.t("session.members"))
        .padding(.top, Size.base)
    }
}
