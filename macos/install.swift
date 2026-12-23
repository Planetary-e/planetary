// Run through npm run install:mac. Only install a build from this checkout.
import AppKit

let files = FileManager.default
let identifier = "org.planetary-e.owner.preview"
let package = URL(fileURLWithPath: "macos/dist/Planetary.app.zip")
let testing = CommandLine.arguments.dropFirst().elementsEqual(["--test"])
let home = testing ? files.temporaryDirectory.appendingPathComponent(UUID().uuidString) : files.homeDirectoryForCurrentUser
let applications = home.appendingPathComponent("Applications")
let target = applications.appendingPathComponent("Planetary.app")
let backups = home.appendingPathComponent("Library/Application Support/Planetary/Previous Builds")
let staging = applications.appendingPathComponent(".planetary-install-\(UUID().uuidString).noindex")

struct Failure: Error, CustomStringConvertible {
    let description: String
    init(_ reason: String) { description = reason }
}

func run(_ tool: String, _ arguments: [String]) throws {
    let process = Process()
    process.executableURL = URL(fileURLWithPath: "/usr/bin/" + tool)
    process.arguments = arguments
    try process.run()
    process.waitUntilExit()
    guard process.terminationStatus == 0 else { throw Failure("Could not verify or copy the build.") }
}

func verify(_ url: URL) throws {
    let info = url.appendingPathComponent("Contents/Info.plist")
    guard try url.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink == false,
          let data = try? Data(contentsOf: info),
          let dict = try PropertyListSerialization.propertyList(from: data, format: nil) as? [String: Any],
          dict["CFBundleIdentifier"] as? String == identifier,
          dict["CFBundleExecutable"] as? String == "Planetary" else {
        throw Failure("Unexpected app at \(url.path). Leaving it in place.")
    }
    try run("codesign", ["--verify", "--deep", "--strict", url.path])
}

func requireClosed() throws {
    if !testing && !NSRunningApplication.runningApplications(withBundleIdentifier: identifier).isEmpty {
        throw Failure("Quit Planetary before installing the update.")
    }
}

func install() throws {
    try requireClosed()
    let privateMode: [FileAttributeKey: Any] = [.posixPermissions: 0o700]
    try files.createDirectory(at: applications, withIntermediateDirectories: true, attributes: privateMode)
    try files.createDirectory(at: staging, withIntermediateDirectories: false, attributes: privateMode)
    defer { try? files.removeItem(at: staging) }
    try run("ditto", ["-x", "-k", package.path, staging.path])
    let incoming = staging.appendingPathComponent("Planetary.app")
    try verify(incoming)
    if files.fileExists(atPath: target.path) {
        try verify(target)
        try files.createDirectory(at: backups, withIntermediateDirectories: true, attributes: privateMode)
        let backup = backups.appendingPathComponent("Planetary-\(UUID().uuidString).zip")
        try run("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", target.path, backup.path])
        try run("unzip", ["-tq", backup.path])
        try requireClosed()
        // Atomic swap keeps the old app at the staging path until verification.
        guard renamex_np(incoming.path, target.path, UInt32(RENAME_SWAP)) == 0 else {
            throw Failure("Could not replace Planetary. The installed version is unchanged.")
        }
        do { try verify(target) } catch {
            if renamex_np(incoming.path, target.path, UInt32(RENAME_SWAP)) != 0 {
                throw Failure("Restore the previous build from \(backup.path)")
            }
            throw error
        }
        print("Rollback archive at \(backup.path)")
    } else {
        try files.moveItem(at: incoming, to: target)
    }
}

do {
    defer { if testing { try? files.removeItem(at: home) } }
    try install()
    if testing {
        try install()
        try verify(target)
        let copies = try files.contentsOfDirectory(atPath: applications.path)
        let archives = try files.contentsOfDirectory(atPath: backups.path)
        guard copies == ["Planetary.app"], archives.count == 1, archives[0].hasSuffix(".zip") else {
            throw Failure("Extra copies after update")
        }
        try run("ditto", ["-x","-k",backups.appendingPathComponent(archives[0]).path, staging.path])
        try verify(staging.appendingPathComponent("Planetary.app"))
        print("PASS · one app after update and a restorable signed archive")
    } else { print("Installed \(target.path)") }
} catch {
    FileHandle.standardError.write(Data("\(error)\n".utf8))
    exit(1)
}
