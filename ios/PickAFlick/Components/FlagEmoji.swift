/// The flag emoji for an ISO 3166-1 region code, or "" unless it is exactly two letters A–Z.
func flagEmoji(_ region: String) -> String {
    guard region.count == 2, region.unicodeScalars.allSatisfy({ ("A"..."Z").contains($0) }) else { return "" }
    var flag = ""
    for scalar in region.unicodeScalars {
        flag.unicodeScalars.append(Unicode.Scalar(0x1F1E6 - 0x41 + scalar.value)!)
    }
    return flag
}
