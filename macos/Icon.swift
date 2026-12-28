import AppKit

// Finder tile. Keep the workspace itself free of decorative marks.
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
        NSGradient(starting: NSColor(white: 0.075, alpha: 1),
                   ending: NSColor(white: 0.23, alpha: 1))!.draw(in: tile, angle: 90)
        // The stem of the P continues into the tail of a conversation bubble.
        ctx.setFillColor(NSColor.white.cgColor)
        ctx.move(to: CGPoint(x: 324, y: 233))
        ctx.addLine(to: CGPoint(x: 324, y: 754))
        ctx.addLine(to: CGPoint(x: 538, y: 754))
        ctx.addArc(center: CGPoint(x: 538, y: 572), radius: 182,
                   startAngle: .pi / 2, endAngle: -.pi / 2, clockwise: true)
        ctx.addLine(to: CGPoint(x: 434, y: 390))
        ctx.addLine(to: CGPoint(x: 434, y: 320))
        ctx.closePath()
        ctx.addPath(CGPath(roundedRect: CGRect(x: 434, y: 486, width: 184, height: 172),
                           cornerWidth: 86, cornerHeight: 86, transform: nil))
        ctx.fillPath(using: .evenOdd)
        NSGraphicsContext.current = nil
        let name = "icon_\(size)x\(size)" + (scale == 2 ? "@2x" : "") + ".png"
        try image.representation(using: .png, properties: [:])!.write(to: folder.appendingPathComponent(name))
    }
}
