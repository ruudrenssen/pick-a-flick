/// Reads Server-Sent Events line by line and reports each event's name when
/// the blank line that ends it arrives. Data is ignored: for this app every
/// event only means "something changed, refresh".
struct SSEParser {
    private var name: String?
    private var hasFields = false

    mutating func feed(line: String) -> String? {
        if line.isEmpty {
            defer { name = nil; hasFields = false }
            return hasFields ? (name ?? "message") : nil
        }
        if line.hasPrefix(":") { return nil }
        hasFields = true
        if line.hasPrefix("event:") {
            name = line.dropFirst("event:".count).trimmingCharacters(in: .whitespaces)
        }
        return nil
    }
}
