import XCTest

final class CreateJoinTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testCreatesSessionAndShowsLobbyCode() {
        let app = XCUIApplication.launched()
        app.buttons["home.create"].tap()
        let nickname = app.textFields["create.nickname"]
        XCTAssertTrue(nickname.waitForExistence(timeout: 30))
        nickname.tap()
        nickname.typeText("Ripley")
        let netflix = app.buttons["service.8"]
        XCTAssertTrue(netflix.waitForExistence(timeout: 30))
        netflix.tap()
        app.buttons["create.submit"].tap()
        let code = app.staticTexts["session.code"]
        // The first Session of a run fetches the movie list from the fake TMDB, which takes a while.
        XCTAssertTrue(code.waitForExistence(timeout: 30))
        XCTAssertEqual(code.label.replacingOccurrences(of: " ", with: "").count, 4)
    }

    @MainActor
    func testJoinUnknownCodeShowsError() {
        let app = XCUIApplication.launched()
        joinFromHome(app, code: "ZZZZ")
        XCTAssertTrue(app.staticTexts["notice.error"].waitForExistence(timeout: 30))
    }

    func testJoinStartedSessionShowsWarning() async throws {
        let host = try await Backend.createSession()
        _ = try await Backend.join(host.session.code, nickname: "Dallas")
        try await Backend.start(host.session.code, token: host.token)
        let app = await XCUIApplication.launched()
        await joinFromHome(app, code: host.session.code)
        let warning = await app.staticTexts["notice.warning"].waitForExistence(timeout: 30)
        XCTAssertTrue(warning)
    }

    @MainActor
    private func joinFromHome(_ app: XCUIApplication, code: String) {
        let field = app.textFields["join.code"]
        XCTAssertTrue(field.waitForExistence(timeout: 30))
        field.tap()
        field.typeText(code)
        app.buttons["join.submit"].tap()
        let nickname = app.textFields["join.nickname"]
        XCTAssertTrue(nickname.waitForExistence(timeout: 30))
        nickname.tap()
        nickname.typeText("Ash")
        app.buttons["join.join"].tap()
    }
}
