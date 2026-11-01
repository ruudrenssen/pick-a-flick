import Observation
import UIKit

/// What Vote and Match draw from a movie: its poster as the screen's artwork
/// and its logo's colours. `ready` turns true once both poster and logo have
/// loaded, so neither pops in halfway; the poster then fades in, then the title.
@MainActor @Observable
final class MovieArt {
    private(set) var poster: UIImage?
    private(set) var colours: LogoTheme?
    private(set) var ready = false
    @ObservationIgnored private var key: [String?]?

    /// Loads the movie's art, unless it already shows this poster and logo.
    func load(_ movie: Movie, loader: ImageLoader = .shared) async {
        let next = [movie.posterUrl, movie.logoUrl]
        guard next != key else { return }
        key = next
        ready = false
        poster = nil
        colours = nil
        async let poster = movie.posterUrl.flatMap(URL.init(string:)).asyncMap { try? await loader.image(for: $0) }
        async let colours = movie.logoUrl.flatMap(URL.init(string:)).asyncMap { await logoColours($0, loader: loader) }
        let (loadedPoster, loadedColours) = await (poster, colours)
        // Cancelled (the screen moved on): forget it, so the next load of this movie starts over.
        if Task.isCancelled {
            if key == next { key = nil }
            return
        }
        guard key == next else { return }
        self.poster = loadedPoster ?? nil
        self.colours = loadedColours ?? nil
        ready = true
    }
}

private extension Optional {
    func asyncMap<T: Sendable>(_ transform: (Wrapped) async -> T) async -> T? {
        guard let self else { return nil }
        return await transform(self)
    }
}
