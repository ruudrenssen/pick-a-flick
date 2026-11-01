import Foundation
import Testing
@testable import PickAFlick

@Suite struct UniversalLinksTests {
    let shareBase = URL(string: "https://moviematch.tech")!

    @Test func parsesCodeFromShareLink() {
        #expect(sessionCode(from: URL(string: "https://moviematch.tech/abcd")!, shareBase: shareBase) == "ABCD")
    }

    @Test func rejectsOtherHosts() {
        #expect(sessionCode(from: URL(string: "https://example.com/ABCD")!, shareBase: shareBase) == nil)
    }

    @Test func rejectsLongerPaths() {
        #expect(sessionCode(from: URL(string: "https://moviematch.tech/ABCDE")!, shareBase: shareBase) == nil)
        #expect(sessionCode(from: URL(string: "https://moviematch.tech/docs/ABCD")!, shareBase: shareBase) == nil)
        #expect(sessionCode(from: URL(string: "https://moviematch.tech/")!, shareBase: shareBase) == nil)
    }
}
