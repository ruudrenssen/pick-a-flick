import Foundation
import HTTPTypes
import OpenAPIRuntime

/// What can go wrong talking to the API, in the cases the screens tell apart.
enum APIError: Error, Equatable, Sendable {
    /// 404: no such Session (it may have expired).
    case notFound
    /// 409: the Session has already started, or voting isn't in progress.
    case conflict
    /// 401: the member token is unknown, so this device is no longer in the Session.
    case unauthorized
    /// The API didn't answer in time.
    case timeout
    case other(String)

    init(status: HTTPResponse.Status) {
        switch status.code {
        case 404: self = .notFound
        case 409: self = .conflict
        case 401: self = .unauthorized
        case 408, 504: self = .timeout
        default: self = .other("HTTP \(status.code)")
        }
    }

    /// Unwraps the runtime's ClientError and URLSession's errors.
    init(_ error: any Error) {
        if let api = error as? APIError {
            self = api
        } else if let client = error as? ClientError {
            self = APIError(client.underlyingError)
        } else if let url = error as? URLError, url.code == .timedOut {
            self = .timeout
        } else {
            self = .other(String(describing: error))
        }
    }
}

/// Turns every non-2xx response into an APIError before the generated code decodes it.
struct StatusMiddleware: ClientMiddleware {
    func intercept(
        _ request: HTTPRequest,
        body: HTTPBody?,
        baseURL: URL,
        operationID: String,
        next: @Sendable (HTTPRequest, HTTPBody?, URL) async throws -> (HTTPResponse, HTTPBody?)
    ) async throws -> (HTTPResponse, HTTPBody?) {
        let (response, responseBody) = try await next(request, body, baseURL)
        guard (200..<300).contains(response.status.code) else { throw APIError(status: response.status) }
        return (response, responseBody)
    }
}

/// Adds `Authorization: Bearer <member token>` when this device has one.
struct BearerMiddleware: ClientMiddleware {
    let token: @Sendable () -> String?

    func intercept(
        _ request: HTTPRequest,
        body: HTTPBody?,
        baseURL: URL,
        operationID: String,
        next: @Sendable (HTTPRequest, HTTPBody?, URL) async throws -> (HTTPResponse, HTTPBody?)
    ) async throws -> (HTTPResponse, HTTPBody?) {
        var request = request
        if let token = token() { request.headerFields[.authorization] = "Bearer \(token)" }
        return try await next(request, body, baseURL)
    }
}
