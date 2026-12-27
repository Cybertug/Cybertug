import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

// Derive all launch resolutions from the shipping icon at project generation.
let catalog = URL(fileURLWithPath: "GPS/Assets.xcassets", isDirectory: true)
let icon = catalog.appendingPathComponent("AppIcon.appiconset/AppIcon.png")
let images = catalog.appendingPathComponent("ZonePilotLogo.imageset", isDirectory: true)
try FileManager.default.createDirectory(at: images, withIntermediateDirectories: true)
guard let source = CGImageSourceCreateWithURL(icon as CFURL, nil),
      let mark = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
    fatalError("Cannot decode ZonePilot app icon")
}
var entries = [[String:String]]()
for scale in 1...3 {
    let pixels = 124 * scale
    let width = CGFloat(pixels)
    let rect = CGRect(x: 0, y: 0, width: width, height: width)
    let name = "ZonePilotLogo-\(scale).png"
    let url = images.appendingPathComponent(name)
    guard let canvas = CGContext(data: nil, width: pixels, height: pixels, bitsPerComponent: 8,
                                 bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                 bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else {
        fatalError("Cannot create launch image")
    }
    canvas.clear(rect)
    canvas.addPath(CGPath(roundedRect: rect, cornerWidth: width * 0.225, cornerHeight: width * 0.225, transform: nil))
    canvas.clip()
    canvas.interpolationQuality = .high
    canvas.draw(mark, in: rect)
    guard let image = canvas.makeImage(),
          let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else {
        fatalError("Cannot prepare launch image")
    }
    CGImageDestinationAddImage(dest, image, nil)
    precondition(CGImageDestinationFinalize(dest))
    entries.append(["idiom":"universal", "scale":"\(scale)x", "filename":name])
}
let manifest: [String:Any] = ["info":["version":1, "author":"xcode"], "images":entries,
                              "properties":["template-rendering-intent":"original"]]
try JSONSerialization.data(withJSONObject:manifest, options:[.prettyPrinted,.sortedKeys])
    .write(to:images.appendingPathComponent("Contents.json"))
