import XCTest

final class MatchTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    /// The fake TMDB puts every movie on Netflix (8) and Disney Plus (337).
    private func match(providers: [Int]) async throws -> XCUIApplication {
        let host = try await Backend.createSession(providers: providers)
        let app = await XCUIApplication.launched()
        await app.join(host.session.code, nickname: "Ripley")
        try await Backend.start(host.session.code, token: host.token)
        let title = await app.descendants(matching: .any)["movie.title"]
        let shown = await title.waitForExistence(timeout: 30)
        XCTAssertTrue(shown)
        let first = await title.label
        await app.buttons["vote.approve"].tap()
        try await Backend.vote(host.session.code, token: host.token, approving: first)
        let matched = await app.otherElements["screen.matched"].waitForExistence(timeout: 30)
        XCTAssertTrue(matched)
        return app
    }

    func testMatchShowsServicesHeadingWithServices() async throws {
        let app = try await match(providers: [8])
        let heading = await app.staticTexts["match.watchOn"].waitForExistence(timeout: 5)
        XCTAssertTrue(heading)
    }

    func testMatchHasNoHeadingWithoutServices() async throws {
        // A provider the fake TMDB never lists, so the movie is on none of the Host's services.
        let app = try await match(providers: [9999])
        let heading = await app.staticTexts["match.watchOn"].exists
        XCTAssertFalse(heading)
    }
}

extension XCUIApplication {
    /// Joins a Session by code from Home.
    @MainActor
    func join(_ code: String, nickname: String) {
        let field = textFields["join.code"]
        XCTAssertTrue(field.waitForExistence(timeout: 30))
        field.tap()
        field.typeText(code)
        buttons["join.submit"].tap()
        let name = textFields["join.nickname"]
        XCTAssertTrue(name.waitForExistence(timeout: 30))
        name.tap()
        name.typeText(nickname)
        buttons["join.join"].tap()
    }
}
