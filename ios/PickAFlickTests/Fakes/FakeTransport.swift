import Foundation
import HTTPTypes
import OpenAPIRuntime

/// Records requests and answers them with canned responses, standing in for URLSession.
final class FakeTransport: ClientTransport, @unchecked Sendable {
    struct Sent {
        let request: HTTPRequest
        let body: String
    }

    private(set) var sent: [Sent] = []
    var respond: (HTTPRequest) throws -> (status: Int, json: String?)

    init(respond: @escaping (HTTPRequest) throws -> (status: Int, json: String?) = { _ in (200, "{}") }) {
        self.respond = respond
    }

    func send(_ request: HTTPRequest, body: HTTPBody?, baseURL: URL, operationID: String) async throws -> (HTTPResponse, HTTPBody?) {
        let text = if let body { try await String(collecting: body, upTo: 1_000_000) } else { "" }
        sent.append(Sent(request: request, body: text))
        let (status, json) = try respond(request)
        var response = HTTPResponse(status: .init(code: status))
        if json != nil { response.headerFields[.contentType] = "application/json" }
        return (response, json.map { HTTPBody($0) })
    }
}

enum Fixtures {
    static func movie(id: Int = 7) -> String {
        """
        {"id":\(id),"title":"Alien","overview":"In space…","releaseDate":"1979-05-25","posterUrl":null,"voteAverage":8.2,
         "logoUrl":null,"credits":{"directors":["Ridley Scott"],"writers":[],"music":[],"cast":[]},"genres":["Horror"],
         "originCountries":["US"],"originalLanguage":"en","certification":"16","services":[]}
        """
    }

    static func session(status: String = "lobby", match: String = "null") -> String {
        """
        {"code":"ABCD","status":"\(status)","settings":{"region":"NL","providers":[8],"kidsMode":false,"shuffle":false},
         "you":{"id":"m1","nickname":"Ripley","language":"en","isHost":true},
         "members":[{"id":"m1","nickname":"Ripley","language":"en","isHost":true},{"id":"m2","nickname":"Dallas","language":"nl","isHost":false}],
         "moviesLeft":250,"canLoadMore":false,"match":\(match)}
        """
    }

    static let error = #"{"error":"Not Found","message":"No such session"}"#
}
