import Foundation

/// The language every chain ends in, as TMDB writes it.
let defaultLanguage = "en-US"

/// The language without its region: `nl` for `nl-NL`.
func baseLanguage(_ code: String) -> String {
    String(code.split(separator: "-").first ?? Substring(code))
}

/// Turns `nl`, `nl-nl` or `nl_NL` into TMDB's `nl-NL` form, or nil when it can't.
func normalizeLanguage(_ raw: String?) -> String? {
    guard let raw, !raw.isEmpty else { return nil }
    let parts = raw.replacingOccurrences(of: "_", with: "-").split(separator: "-", omittingEmptySubsequences: false)
    guard parts.count <= 2 else { return nil }
    let language = parts[0].lowercased()
    guard language.count == 2, language.allSatisfy({ $0.isASCII && $0.isLetter }) else { return nil }
    guard parts.count == 2 else { return language }
    let region = parts[1].uppercased()
    guard region.count == 2, region.allSatisfy({ $0.isASCII && $0.isLetter }) else { return nil }
    return "\(language)-\(region)"
}

/// The chain to try when the API hasn't sent one: the language, its base, then English.
func defaultChain(_ code: String) -> [String] {
    var chain: [String] = []
    for candidate in [code, baseLanguage(code), defaultLanguage] where !chain.contains(candidate) {
        chain.append(candidate)
    }
    return chain
}

/// Anything with a TMDB language code, such as the API's Language.
protocol LanguageLike {
    var code: String { get }
}

/// One option per language that has labels: the bare base code, unless the
/// current selection is itself a listed variant, in which case that one is kept.
func languageOptions<L: LanguageLike>(_ languages: [L], current: String, hasLabels: (String) -> Bool) -> [L] {
    var order: [String] = []
    var byBase: [String: L] = [:]
    for language in languages where hasLabels(language.code) {
        let base = baseLanguage(language.code)
        if let previous = byBase[base] {
            if previous.code.contains("-") { byBase[base] = language }
        } else {
            order.append(base)
            byBase[base] = language
        }
    }
    if let match = languages.first(where: { $0.code == current }), hasLabels(current) {
        let base = baseLanguage(current)
        if byBase[base] == nil { order.append(base) }
        byBase[base] = match
    }
    return order.compactMap { byBase[$0] }
}

/// UI labels in one language, falling back along a chain and then English.
/// Placeholders are written `{name}` and filled in by name, as on the web.
struct Labels {
    let chain: [String]
    private let lookup: (String, String) -> String?

    init(chain: [String], lookup: @escaping (String, String) -> String?) {
        self.chain = chain
        self.lookup = lookup
    }

    func t(_ key: String, _ params: [String: String] = [:]) -> String {
        let text = (chain + ["en"]).lazy.compactMap { lookup($0, key) }.first ?? key
        return Self.fill(text, params)
    }

    private static func fill(_ text: String, _ params: [String: String]) -> String {
        var result = ""
        var rest = Substring(text)
        while let open = rest.firstIndex(of: "{") {
            result += rest[..<open]
            let afterOpen = rest.index(after: open)
            guard let close = rest[afterOpen...].firstIndex(of: "}") else { break }
            let name = String(rest[afterOpen..<close])
            if !name.isEmpty, name.allSatisfy({ $0.isLetter || $0.isNumber || $0 == "_" }), let value = params[name] {
                result += value
            } else {
                result += rest[open...close]
            }
            rest = rest[rest.index(after: close)...]
        }
        return result + rest
    }
}

/// Labels from the app bundle's .lproj folders, which Xcode builds from Localizable.xcstrings.
enum BundleLabels {
    private static let missing = "\u{0}missing"

    static func hasLabels(_ code: String) -> Bool {
        baseLanguage(code) == "en" || folder(code) != nil
    }

    static func lookup(_ code: String, _ key: String) -> String? {
        guard let path = folder(code), let bundle = Bundle(path: path) else { return nil }
        let value = bundle.localizedString(forKey: key, value: missing, table: "Localizable")
        return value == missing ? nil : value
    }

    /// The code's own .lproj (a regional file such as pt-BR), else its base language's.
    private static func folder(_ code: String) -> String? {
        Bundle.main.path(forResource: code, ofType: "lproj")
            ?? Bundle.main.path(forResource: baseLanguage(code), ofType: "lproj")
    }
}
