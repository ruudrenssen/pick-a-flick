import Foundation

/// Follows a Session's event stream and yields one "refresh now" signal for
/// each (re)connection and each event. When the connection drops it waits
/// 1, 2, 4, 8 and then 15 seconds between attempts, starting over at 1 after
/// an event arrives. Stopping the consuming task stops the stream.
final class EventStream: Sendable {
    typealias Lines = @Sendable (URL) async throws -> AsyncThrowingStream<String, Error>
    typealias Sleep = @Sendable (Duration) async throws -> Void

    static let backoff: [Duration] = [1, 2, 4, 8, 15].map { Duration.seconds($0) }

    private let url: URL
    private let lines: Lines
    private let sleep: Sleep

    init(url: URL, lines: @escaping Lines = EventStream.urlSessionLines, sleep: @escaping Sleep = { try await Task.sleep(for: $0) }) {
        self.url = url
        self.lines = lines
        self.sleep = sleep
    }

    func events() -> AsyncStream<Void> {
        AsyncStream { continuation in
            let task = Task { [url, lines, sleep] in
                var failures = 0
                while !Task.isCancelled {
                    do {
                        let stream = try await lines(url)
                        continuation.yield()
                        var parser = SSEParser()
                        for try await line in stream {
                            if parser.feed(line: line) != nil {
                                failures = 0
                                continuation.yield()
                            }
                        }
                    } catch let failure as APIError where failure == .unauthorized || failure == .notFound {
                        // The token or the Session is gone: one last refresh lets the
                        // model see why (and leave), and retrying can't help.
                        continuation.yield()
                        break
                    } catch {
                        // Dropped or refused: fall through to the wait below.
                    }
                    if Task.isCancelled { break }
                    let wait = EventStream.backoff[min(failures, EventStream.backoff.count - 1)]
                    failures += 1
                    do { try await sleep(wait) } catch { break }
                }
                continuation.finish()
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }

    /// Reads the stream with URLSession, line by line.
    static let urlSessionLines: Lines = { url in
        var request = URLRequest(url: url)
        request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        // The API pings every 25 s, so a minute of silence means a dead connection
        // (say, Wi-Fi to cellular): time out and let the backoff loop reconnect.
        request.timeoutInterval = 60
        let (bytes, response) = try await URLSession.shared.bytes(for: request)
        if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
            throw APIError(status: .init(code: http.statusCode))
        }
        return AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    // Not `bytes.lines`: it skips blank lines, and a blank line ends an event.
                    var line: [UInt8] = []
                    for try await byte in bytes {
                        if byte == UInt8(ascii: "\n") {
                            if line.last == UInt8(ascii: "\r") { line.removeLast() }
                            continuation.yield(String(decoding: line, as: UTF8.self))
                            line.removeAll(keepingCapacity: true)
                        } else {
                            line.append(byte)
                        }
                    }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }
}
