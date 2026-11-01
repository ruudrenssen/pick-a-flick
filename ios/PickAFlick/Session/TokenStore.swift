import Foundation
import Security

/// Member tokens per Session code, so reopening the app rejoins the Session.
protocol TokenStore: Sendable {
    func token(for code: String) -> String?
    func save(_ token: String, for code: String)
    func remove(for code: String)
}

/// Tokens in the Keychain, one item per Session code.
struct KeychainTokenStore: TokenStore {
    var service = "pick-a-flick.member"

    private func query(_ code: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: service,
         kSecAttrAccount as String: code.uppercased()]
    }

    func token(for code: String) -> String? {
        var query = query(code)
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: AnyObject?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess, let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    func save(_ token: String, for code: String) {
        remove(for: code)
        var item = query(code)
        item[kSecValueData as String] = Data(token.utf8)
        item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(item as CFDictionary, nil)
    }

    func remove(for code: String) {
        SecItemDelete(query(code) as CFDictionary)
    }
}

/// Tokens in memory, for tests and previews.
final class MemoryTokenStore: TokenStore, @unchecked Sendable {
    private let lock = NSLock()
    private var tokens: [String: String] = [:]

    func token(for code: String) -> String? { lock.withLock { tokens[code.uppercased()] } }
    func save(_ token: String, for code: String) { lock.withLock { tokens[code.uppercased()] = token } }
    func remove(for code: String) { lock.withLock { _ = tokens.removeValue(forKey: code.uppercased()) } }
}
