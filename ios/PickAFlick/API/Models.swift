import Foundation

// The app's view of the API's JSON, decoded from the generated client's
// payloads (see APIClient). Field names match the API exactly.

struct Region: Codable, Equatable, Hashable, Sendable {
    let code: String
    let name: String
    let kidsMode: Bool
}

struct KidsRating: Codable, Equatable, Sendable {
    let region: String
    let maxCertification: String?
    let meaning: String?
    let options: [String]
}

struct Language: Codable, Equatable, Hashable, Sendable, LanguageLike {
    let code: String
    let englishName: String
    let nativeName: String
    let fallbacks: [String]
}

struct Provider: Codable, Equatable, Hashable, Sendable {
    let id: Int
    let name: String
    let logoUrl: String?
}

struct Settings: Codable, Equatable, Sendable {
    var region: String
    var providers: [Int]
    var kidsMode: Bool
    var shuffle: Bool
}

struct Credits: Codable, Equatable, Sendable {
    struct CastMember: Codable, Equatable, Sendable {
        let name: String
        let character: String
        let profileUrl: String?
    }

    let directors: [String]
    let writers: [String]
    let music: [String]
    let cast: [CastMember]
}

struct Service: Codable, Equatable, Sendable {
    let id: Int
    let name: String
    let logoUrl: String?
}

struct Movie: Codable, Equatable, Identifiable, Sendable {
    let id: Int
    let title: String
    let overview: String
    let releaseDate: String?
    let posterUrl: String?
    let voteAverage: Double
    let logoUrl: String?
    let credits: Credits
    let genres: [String]
    let originCountries: [String]
    let originalLanguage: String?
    let certification: String?
    let services: [Service]
}

struct Member: Codable, Equatable, Identifiable, Sendable {
    let id: String
    let nickname: String
    let language: String
    let isHost: Bool
}

struct SessionView: Codable, Equatable, Sendable {
    enum Status: String, Codable, Sendable {
        case lobby, voting, exhausted, matched
    }

    let code: String
    let status: Status
    let settings: Settings
    let you: Member
    let members: [Member]
    let moviesLeft: Int
    let canLoadMore: Bool
    let match: Movie?
}

struct Joined: Codable, Equatable, Sendable {
    let token: String
    let session: SessionView
}

struct Turn: Codable, Equatable, Sendable {
    enum Status: String, Codable, Sendable {
        case movie, waiting, exhausted, matched
    }

    let status: Status
    let movie: Movie?
}

struct Closest: Codable, Equatable, Sendable {
    let movie: Movie?
    let approvals: Int
    let members: Int
}
