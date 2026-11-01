import XCTest

final class LobbyTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    func testSecondMemberAppearsLive() async throws {
        let app = await XCUIApplication.launched()
        let code = await app.createSession(nickname: "Ripley")
        _ = try await Backend.join(code, nickname: "Dallas")
        let dallas = await app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH[c] 'Dallas'")).firstMatch.waitForExistence(timeout: 30)
        XCTAssertTrue(dallas)
    }

    func testHostStartsSession() async throws {
        let app = await XCUIApplication.launched()
        let code = await app.createSession(nickname: "Ripley")
        _ = try await Backend.join(code, nickname: "Dallas")
        await app.buttons["lobby.start"].tap()
        let voting = await app.otherElements["screen.voting"].waitForExistence(timeout: 30)
        XCTAssertTrue(voting)
    }

    @MainActor
    func testLeaveAloneEndsSession() {
        let app = XCUIApplication.launched()
        _ = app.createSession(nickname: "Ripley")
        app.buttons["session.leave"].tap()
        let alert = app.alerts.firstMatch
        XCTAssertTrue(alert.waitForExistence(timeout: 5))
        XCTAssertTrue(alert.staticTexts["You're the only one here, so leaving ends this session."].exists)
        alert.buttons["Leave"].tap()
        XCTAssertTrue(app.buttons["home.create"].waitForExistence(timeout: 30))
    }
}

extension XCUIApplication {
    /// Creates a Session through the app, as the Host, and returns its code from the Lobby.
    @MainActor
    func createSession(nickname: String) -> String {
        buttons["home.create"].tap()
        let field = textFields["create.nickname"]
        XCTAssertTrue(field.waitForExistence(timeout: 30))
        field.tap()
        field.typeText(nickname)
        let netflix = buttons["service.8"]
        XCTAssertTrue(netflix.waitForExistence(timeout: 30))
        netflix.tap()
        buttons["create.submit"].tap()
        let code = staticTexts["session.code"]
        // The first Session of a run fetches the movie list from the fake TMDB, which takes a while.
        XCTAssertTrue(code.waitForExistence(timeout: 30))
        return code.label.replacingOccurrences(of: " ", with: "")
    }
}
