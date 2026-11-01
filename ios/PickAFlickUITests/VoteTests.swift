import XCTest

final class VoteTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    /// Ripley (the app) and Dallas (the API) in a started Session.
    private func startVoting() async throws -> (XCUIApplication, code: String, dallas: Backend.Joined) {
        let app = await XCUIApplication.launched()
        let code = await app.createSession(nickname: "Ripley")
        let dallas = try await Backend.join(code, nickname: "Dallas")
        await app.buttons["lobby.start"].tap()
        let title = await app.descendants(matching: .any)["movie.title"].waitForExistence(timeout: 30)
        XCTAssertTrue(title)
        return (app, code, dallas)
    }

    @MainActor
    private func title(_ app: XCUIApplication) -> String {
        app.descendants(matching: .any)["movie.title"].label
    }

    @MainActor
    private func waitForTitle(_ app: XCUIApplication, other than first: String) -> Bool {
        let changed = NSPredicate(format: "label != %@", first)
        let element = app.descendants(matching: .any)["movie.title"]
        return XCTWaiter().wait(for: [XCTNSPredicateExpectation(predicate: changed, object: element)], timeout: 30) == .completed
    }

    func testSwipeRightApproves() async throws {
        let (app, _, _) = try await startVoting()
        let first = await title(app)
        await app.descendants(matching: .any)["vote.card"].swipeRight(velocity: .fast)
        let next = await waitForTitle(app, other than: first)
        XCTAssertTrue(next)
    }

    func testButtonDeclineShowsNextMovie() async throws {
        let (app, _, _) = try await startVoting()
        let first = await title(app)
        await app.buttons["vote.decline"].tap()
        let next = await waitForTitle(app, other than: first)
        XCTAssertTrue(next)
    }

    func testVoteToMatch() async throws {
        let (app, code, dallas) = try await startVoting()
        let first = await title(app)
        await app.buttons["vote.approve"].tap()
        // Dallas approves the movie Ripley approved, declining any other first.
        try await Backend.vote(code, token: dallas.token, approving: first)
        let matched = await app.otherElements["screen.matched"].waitForExistence(timeout: 30)
        XCTAssertTrue(matched)
    }
}
