import AppKit

// Reuse the workspace's ring, orbit and satellite at each Finder resolution.
let folder = URL(fileURLWithPath: CommandLine.arguments[1])
for size in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let n = size * scale
        let image = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: n, pixelsHigh: n, bitsPerSample: 8,
                                     samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
                                     bytesPerRow: 0, bitsPerPixel: 0)!
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: image)
        let ctx = NSGraphicsContext.current!.cgContext
        ctx.scaleBy(x: CGFloat(n)/1024, y: CGFloat(n)/1024)
        let tile = NSBezierPath(roundedRect: NSRect(x: 96, y: 96, width: 832, height: 832), xRadius: 188, yRadius: 188)
        NSGradient(starting: NSColor(srgbRed: 0.06, green: 0.23, blue: 0.19, alpha: 1),
                   ending: NSColor(srgbRed: 0.23, green: 0.47, blue: 0.35, alpha: 1))!.draw(in: tile, angle: 75)
        ctx.translateBy(x: 512, y: 512)
        ctx.rotate(by: .pi / 5)
        ctx.setLineWidth(36)
        ctx.setStrokeColor(NSColor(srgbRed: 1, green: 0.98, blue: 0.90, alpha: 1).cgColor)
        ctx.strokeEllipse(in: CGRect(x: -220, y: -220, width: 440, height: 440))
        ctx.strokeEllipse(in: CGRect(x: -356, y: -112, width: 712, height: 224))
        ctx.setFillColor(NSColor(srgbRed: 0.89, green: 0.97, blue: 0.56, alpha: 1).cgColor)
        ctx.fillEllipse(in: CGRect(x: 224, y: 32, width: 104, height: 104))
        NSGraphicsContext.current = nil
        let name = "icon_\(size)x\(size)" + (scale == 2 ? "@2x" : "") + ".png"
        try image.representation(using: .png, properties: [:])!.write(to: folder.appendingPathComponent(name))
    }
}
