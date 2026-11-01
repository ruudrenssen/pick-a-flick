import CoreGraphics
import UIKit

/// Vote and Match take their theme from the movie's logo: the logo's most
/// saturated common colour becomes the accent, nudged lighter until the
/// screen stays readable. A port of web/src/logoColours.ts; keep the two alike.
struct LogoTheme: Equatable, Sendable {
    let shade: RGB
    let accent: RGB
    let inkLabel: RGB
    let ink: RGB
}

private typealias Channels = SIMD3<Double>

// Text on the primary button (--on-accent) and the field background (--field).
private let onAccent = Channels(0x18, 0x18, 0x1C)
private let field = Channels(23, 23, 24)
private let minContrast = 4.5
// A colour must cover this share of the logo to count as "common".
private let minShare = 0.05
private let sampleSize = 64

/// Picks theme colours from a logo's RGBA pixels, or nil when it has no usable colour.
func pickColours(_ pixels: [UInt8]) -> LogoTheme? {
    // Group opaque pixels into coarse 3-bit-per-channel buckets, so the shades
    // that anti-aliasing adds around a colour count towards it.
    var buckets: [Int: (count: Int, sum: Channels)] = [:]
    var order: [Int] = []
    var opaque = 0
    for i in stride(from: 0, to: pixels.count - 3, by: 4) where pixels[i + 3] >= 128 {
        opaque += 1
        let key = (Int(pixels[i] >> 5) << 6) | (Int(pixels[i + 1] >> 5) << 3) | Int(pixels[i + 2] >> 5)
        if buckets[key] == nil { order.append(key) }
        var bucket = buckets[key] ?? (0, .zero)
        bucket.count += 1
        bucket.sum += Channels(Double(pixels[i]), Double(pixels[i + 1]), Double(pixels[i + 2]))
        buckets[key] = bucket
    }
    guard opaque > 0 else { return nil }

    // In first-seen order, as the web's Map, so ties pick the same colour.
    let common = order.compactMap { buckets[$0] }
        .filter { Double($0.count) >= Double(opaque) * minShare }
        .map { $0.sum / Double($0.count) }
    guard var best = common.first else { return nil }
    for colour in common.dropFirst() where saturation(colour) > saturation(best) { best = colour }

    let accent = lightenUntil(best) { contrast($0, onAccent) >= minContrast && contrast($0, field) >= minContrast }
    // Values and secondary buttons read as a paler tint of the accent, like the drawn themes.
    let ink = mix(accent, Channels(255, 255, 255), 0.875)
    let shade = mix(accent, .zero, 0.95)
    return LogoTheme(shade: rgb(shade), accent: rgb(accent), inkLabel: rgb(accent), ink: rgb(ink))
}

/// Contrast ratio between two colours, as WCAG defines it.
func contrast(_ a: RGB, _ b: RGB) -> Double {
    contrast(channels(a), channels(b))
}

/// Loads a logo and picks its colours; nil when it can't be loaded or read.
func logoColours(_ url: URL, loader: ImageLoader = .shared) async -> LogoTheme? {
    guard let image = try? await loader.image(for: url), let pixels = readPixels(image) else { return nil }
    return pickColours(pixels)
}

/// Draws an image small, at most 64 pixels on its longer side, and returns its RGBA pixels.
func readPixels(_ image: UIImage) -> [UInt8]? {
    guard let cgImage = image.cgImage else { return nil }
    let scale = Double(sampleSize) / Double(max(cgImage.width, cgImage.height, 1))
    let width = max(1, Int((Double(cgImage.width) * scale).rounded()))
    let height = max(1, Int((Double(cgImage.height) * scale).rounded()))
    var pixels = [UInt8](repeating: 0, count: width * height * 4)
    // Unpremultiplied alpha isn't drawable, so draw premultiplied and undo it.
    let drawn = pixels.withUnsafeMutableBytes { buffer -> Bool in
        guard let context = CGContext(data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8,
                                      bytesPerRow: width * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
        context.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
        return true
    }
    guard drawn else { return nil }
    for i in stride(from: 0, to: pixels.count, by: 4) {
        let alpha = Int(pixels[i + 3])
        guard alpha > 0, alpha < 255 else { continue }
        for c in 0..<3 { pixels[i + c] = UInt8(min(255, Int(pixels[i + c]) * 255 / alpha)) }
    }
    return pixels
}

private func saturation(_ colour: Channels) -> Double {
    let high = max(colour.x, colour.y, colour.z) / 255
    let low = min(colour.x, colour.y, colour.z) / 255
    let lightness = (high + low) / 2
    return high == low ? 0 : (high - low) / (1 - abs(2 * lightness - 1))
}

private func lightenUntil(_ colour: Channels, _ ok: (Channels) -> Bool) -> Channels {
    var amount = 0.0
    while amount < 1 {
        let candidate = mix(colour, Channels(255, 255, 255), amount)
        if ok(candidate) { return candidate }
        amount += 0.05
    }
    return Channels(255, 255, 255)
}

private func mix(_ a: Channels, _ b: Channels, _ amount: Double) -> Channels {
    a + (b - a) * amount
}

private func luminance(_ colour: Channels) -> Double {
    func linear(_ v: Double) -> Double {
        let c = v / 255
        return c <= 0.03928 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4)
    }
    return 0.2126 * linear(colour.x) + 0.7152 * linear(colour.y) + 0.0722 * linear(colour.z)
}

private func contrast(_ a: Channels, _ b: Channels) -> Double {
    let (la, lb) = (luminance(a), luminance(b))
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)
}

private func channels(_ colour: RGB) -> Channels {
    Channels(Double(colour.red), Double(colour.green), Double(colour.blue))
}

private func rgb(_ colour: Channels) -> RGB {
    RGB(red: UInt8(colour.x.rounded()), green: UInt8(colour.y.rounded()), blue: UInt8(colour.z.rounded()))
}
