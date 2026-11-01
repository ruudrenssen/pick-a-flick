import Foundation
import Testing
@testable import PickAFlick

@Suite struct AppConfigTests {
    @Test func readsURLsFromInfo() throws {
        let config = try AppConfig(info: ["API_BASE_URL": "http://localhost:3000", "SHARE_BASE_URL": "https://example.test"])
        #expect(config.apiBaseURL == URL(string: "http://localhost:3000"))
        #expect(config.shareBaseURL == URL(string: "https://example.test"))
    }

    @Test func throwsWhenAPIBaseURLMissing() {
        #expect(throws: AppConfig.Problem.missing("API_BASE_URL")) {
            try AppConfig(info: ["SHARE_BASE_URL": "https://example.test"])
        }
    }

    @Test func throwsWhenURLHasNoHost() {
        #expect(throws: AppConfig.Problem.invalid("SHARE_BASE_URL")) {
            try AppConfig(info: ["API_BASE_URL": "http://localhost:3000", "SHARE_BASE_URL": "not a url"])
        }
    }
}
