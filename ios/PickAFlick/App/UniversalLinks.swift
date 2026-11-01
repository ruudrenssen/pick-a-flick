import Foundation

/// The Session code in a share link (`https://<share domain>/<CODE>`), or nil
/// when the link is for another site or another page.
func sessionCode(from url: URL, shareBase: URL) -> String? {
    guard url.host()?.lowercased() == shareBase.host()?.lowercased() else { return nil }
    let parts = url.path().split(separator: "/")
    guard parts.count == 1, let code = parts.first, code.count == 4,
          code.allSatisfy({ $0.isASCII && $0.isLetter }) else { return nil }
    return code.uppercased()
}
