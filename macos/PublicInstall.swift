#if DAILY
import AppKit

// The copy is always this running application. No URLs, archives, shell
// strings or other applications are accepted from the web workspace.
enum PublicInstall {
    enum Failure: Error { case location, occupied, signature }
    static let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as! String
    static let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as! String
    static var folder: String { "Planetary Public \(version) (\(build)).noindex" }

    // Signature verification checks integrity. A local ad hoc signature
    // provides no distribution identity or Apple notarization.
    private static func verify(_ app: URL) throws {
        let check = Process()
        check.executableURL = URL(fileURLWithPath: "/usr/bin/codesign")
        check.arguments = ["--verify", "--deep", "--strict", app.path]
        check.standardError = FileHandle.nullDevice
        try check.run()
        check.waitUntilExit()
        guard check.terminationStatus == 0 else { throw Failure.signature }
    }

    static func install(in home: URL) throws -> URL {
        let files = FileManager.default
        let applications = home.appendingPathComponent("Applications", isDirectory: true)
        let mode: [FileAttributeKey: Any] = [.posixPermissions: 0o700]
        if !files.fileExists(atPath: applications.path) {
            try files.createDirectory(at: applications, withIntermediateDirectories: false, attributes: mode)
        }
        var info = stat()
        guard build.wholeMatch(of: #/[0-9]+/#) != nil,
              version.wholeMatch(of: #/[0-9]+\.[0-9]+\.[0-9]+/#) != nil,
              lstat(applications.path, &info) == 0, info.st_uid == getuid(),
              info.st_mode & S_IFMT == S_IFDIR, info.st_mode & 0o022 == 0 else { throw Failure.location }
        let target = applications.appendingPathComponent(folder)
        guard !files.fileExists(atPath: target.path) else { throw Failure.occupied }
        let staging = applications.appendingPathComponent(".planetary-\(UUID().uuidString).noindex")
        try files.createDirectory(at: staging, withIntermediateDirectories: false, attributes: mode)
        defer { try? files.removeItem(at: staging) }
        let copy = staging.appendingPathComponent("Planetary.app")
        try files.copyItem(at: Bundle.main.bundleURL, to: copy)
        #if SMOKE
        if CommandLine.arguments.last == "install-damaged" {
            try Data("invalid".utf8).write(to: copy.appendingPathComponent("Contents/Resources/local/LICENSE"), options: .atomic)
        }
        #endif
        try verify(copy)
        // Publish the verified directory only when no previous entry exists,
        // including a broken link or a racing second installation.
        guard renamex_np(staging.path, target.path, UInt32(RENAME_EXCL)) == 0 else { throw Failure.location }
        return target.appendingPathComponent("Planetary.app")
    }
}

extension Planetary {
    @objc func installPublic(_ item: NSMenuItem) {
        let prompt = NSAlert()
        prompt.messageText = "Keep this version in Applications?"
        prompt.informativeText = "Copy Planetary \(PublicInstall.version) (\(PublicInstall.build)) into a new folder in your home Applications folder. Your work stays in place. Earlier copies remain available."
        prompt.addButton(withTitle: "Install")
        prompt.addButton(withTitle: "Cancel")
        guard prompt.runModal() == .alertFirstButtonReturn else { return }
        item.isEnabled = false
        Task {
            defer { item.isEnabled = true }
            let alert = NSAlert()
            do {
                let home = FileManager.default.homeDirectoryForCurrentUser
                let url = try await Task.detached { try PublicInstall.install(in: home) }.value
                alert.messageText = "Planetary is ready"
                alert.informativeText = "Keep working here. Next time, open the copy in \(PublicInstall.folder). Quit Planetary before changing copies."
                alert.addButton(withTitle: "Show in Finder")
                alert.addButton(withTitle: "Done")
                if alert.runModal() == .alertFirstButtonReturn { NSWorkspace.shared.activateFileViewerSelecting([url]) }
                return
            } catch PublicInstall.Failure.occupied {
                alert.messageText = "That folder already exists"
                alert.informativeText = "Nothing was replaced. Check \(PublicInstall.folder) in your home Applications folder."
            } catch {
                alert.messageText = "Planetary couldn’t verify or save the copy"
                alert.informativeText = "Earlier builds and your workspace are untouched. Keep your original archive and check that Applications is writable and there is enough free space."
            }
            alert.runModal()
        }
    }
}
#endif
