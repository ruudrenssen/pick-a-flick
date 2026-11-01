import Testing
@testable import PickAFlick

@Suite struct LeaveTextTests {
    let labels = Labels(chain: ["en"]) { _, key in key + "|{name}" }

    @Test func aloneEndsSession() {
        #expect(leaveText(TestData.session(members: [TestData.ripley]), labels: labels) == "leave.introLast|{name}")
    }

    @Test func hostInLobbyNamesNextHost() {
        #expect(leaveText(TestData.session(), labels: labels) == "leave.introHost|Dallas")
    }

    @Test func hostAfterStartNamesNextHost() {
        #expect(leaveText(TestData.session(status: .voting), labels: labels) == "leave.introLockedHost|Dallas")
    }

    @Test func guestInLobbyCanRejoin() {
        #expect(leaveText(TestData.session(you: TestData.dallas), labels: labels) == "leave.intro|{name}")
    }

    @Test func guestAfterStartCannotRejoin() {
        #expect(leaveText(TestData.session(status: .voting, you: TestData.dallas), labels: labels) == "leave.introLocked|{name}")
    }
}
