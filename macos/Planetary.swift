import AppKit
import WebKit
import PDFKit
import Vision

@main @MainActor
final class Planetary: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate {
    private let child = Process()
    private let lifetime = Pipe()
    private var statusItem: NSStatusItem?
    private var rehearsal: Planetary?
    private weak var primary: Planetary?
    private(set) var entry: URL?
    #if DAILY
    private let personal = true
    #elseif SMOKE
    private var personal: Bool { primary == nil && (CommandLine.arguments[2].hasPrefix("personal") || CommandLine.arguments[2].hasPrefix("negotiation") || CommandLine.arguments[2] == "windows") }
    #else
    private var personal: Bool { primary == nil && !CommandLine.arguments.contains("--rehearsal") }
    #endif
    var window: NSWindow!
    #if VOICE
    private let voice = MacVoice()
    @objc private func endVoice(_ notification: Notification) { voice.stop() }
    func windowDidResignKey(_ notification: Notification) { voice.stop() }
    func windowWillClose(_ notification: Notification) { voice.stop() }
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) { voice.stop() }
    #endif
    var web: WKWebView!
    private var contributor: URL?
    private var port: Int?
    private var stopping = false
    #if SMOKE
    var handoffs = 0
    #endif

    static func main() {
        #if SMOKE && DAILY
        if CommandLine.arguments[2].hasPrefix("install-") {
            smokeInstall()
            return
        }
        #endif
        #if !SMOKE && !PHONE_TRIAL
        // Finder normally reopens the existing instance. Direct launches
        // should also bring it forward before starting another node.
        if let id = Bundle.main.bundleIdentifier,
           let running = NSRunningApplication.runningApplications(withBundleIdentifier: id).first(where: {
               $0.processIdentifier != getpid() && !$0.isTerminated
           }), let url = running.bundleURL {
            NSWorkspace.shared.openApplication(at: url, configuration: NSWorkspace.OpenConfiguration()) { _, _ in
                exit(0)
            }
            RunLoop.main.run()
            return
        }
        #endif
        let app = NSApplication.shared
        let controller = Planetary()
        app.setActivationPolicy(.regular)
        app.delegate = controller
        withExtendedLifetime(controller) { app.run() }
    }

    @objc private func workspaceAction(_ sender: NSMenuItem) {
        if let rehearsal, rehearsal.window.isKeyWindow {
            rehearsal.workspaceAction(sender)
            return
        }
        guard let command = sender.representedObject as? String, let web, local(web.url) else { return }
        web.callAsyncJavaScript("window.dispatchEvent(new CustomEvent('planetary-menu',{detail:command}))",
                                arguments: ["command":command], in: nil, in: .page, completionHandler: nil)
    }

    @objc func showNode() {
        NSApp.unhide(nil)
        NSApp.activate(ignoringOtherApps: true)
        window.deminiaturize(nil)
        window.makeKeyAndOrderFront(nil)
        // WebKit can still report hidden after a Dock or menu reopen.
        if let web, local(web.url) {
            web.evaluateJavaScript("window.dispatchEvent(new Event('planetary-reopen'))")
        }
    }

    @objc private func openRehearsal() {
        if let rehearsal {
            rehearsal.showNode()
            return
        }
        // Separate WebKit store, service, pipe and workspace. One app owns
        // both windows and has just one Dock icon and menu bar item.
        let other = Planetary()
        other.primary = self
        rehearsal = other
        other.openWindow()
    }

    private func menus() {
        let bar = NSMenu()
        func menu(_ title: String) -> NSMenu {
            let item = bar.addItem(withTitle: title, action: nil, keyEquivalent: "")
            let menu = NSMenu(title: title)
            item.submenu = menu
            return menu
        }
        let app = menu("Planetary")
        let status = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        statusItem = status
        status.button?.image = NSImage(systemSymbolName: "globe", accessibilityDescription: "Planetary")
        status.button?.toolTip = personal ? "Planetary · Running on this Mac" : "Planetary · Rehearsal"
        #if PHONE_TRIAL
        status.button?.toolTip = "Planetary · Temporary iPhone trial"
        #elseif DAILY
        status.button?.toolTip = "Planetary · Public workspace · Build \(PublicInstall.build)"
        #endif
        let quick = NSMenu()
        status.menu = quick
        for items in [app,quick] {
            items.addItem(withTitle: personal ? "Show Planetary" : "Show Rehearsal",
                          action: #selector(showNode), keyEquivalent: "").target = self
            #if !DAILY
            if personal {
                items.addItem(withTitle: "Open Fictional Workspace", action: #selector(openRehearsal), keyEquivalent: "").target = self
            }
            #endif
            items.addItem(.separator())
        }
        quick.addItem(withTitle: "Quit Planetary", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        app.addItem(withTitle: "About Planetary", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        @discardableResult func shortcut(_ menu: NSMenu, _ name: String, _ key: String, _ command: String) -> NSMenuItem {
            let item = menu.addItem(withTitle: name, action: #selector(workspaceAction(_:)), keyEquivalent: key)
            item.target = self
            item.representedObject = command
            return item
        }
        shortcut(app, "Settings…", ",", "settings")
        #if DAILY && !SMOKE && !PHONE_TRIAL
        app.addItem(withTitle: "Install Public Workspace…", action: #selector(installPublic(_:)), keyEquivalent: "").target = self
        #endif
        app.addItem(.separator())
        app.addItem(withTitle: "Hide Planetary", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: "Quit Planetary", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let project = menu("Project")
        shortcut(project, "New Project", "n", "new")
        shortcut(project, "Search Projects…", "k", "search")
        shortcut(project, "Today", "1", "today")
        let edit = menu("Edit")
        for (name,key) in [("Undo","z"),("Redo","Z"),("Cut","x"),("Copy","c"),("Paste","v"),("Select All","a")] {
            edit.addItem(withTitle: name, action: NSSelectorFromString(name.prefix(1).lowercased()+name.dropFirst().replacingOccurrences(of: " ", with: "")+":"), keyEquivalent: key)
        }
        shortcut(menu("View"), "Toggle Sidebar", "s", "sidebar").keyEquivalentModifierMask = [.control, .command]
        let view = menu("Window")
        view.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        view.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        NSApp.windowsMenu = view
        NSApp.mainMenu = bar
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        menus()
        openWindow()
    }

    private func openWindow() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        #if SMOKE
        // A disposable test window can be fully occluded on a build host.
        // Keep its test timers running without changing the shipped app.
        config.preferences.inactiveSchedulingPolicy = .none
        #endif
        #if DAILY && SMOKE
        config.userContentController.add(self, name: "testFilePicker")
        #endif
        #if DAILY && !PHONE_TRIAL
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "planetaryPDF")
        #endif
        #if !DAILY && !PHONE_TRIAL
        if personal {
            #if VOICE
            config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "planetaryVoice")
            #endif
            config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "planetaryOCR")
        }
        #endif
        config.userContentController.add(self, name: "planetarySignIn")
        config.userContentController.add(self, name: "planetaryContributor")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        window = NSWindow(contentRect: NSRect(x: 0,y: 0,width: 1120,height: 800),
                          styleMask: [.titled,.closable,.miniaturizable,.resizable], backing: .buffered, defer: false)
        window.title = personal ? "Planetary" : "Planetary · Fictional Workspace"
        #if PHONE_TRIAL
        window.title = "Planetary · Temporary iPhone trial · Fictional only"
        #elseif DAILY
        window.title = "Planetary · Public workspace"
        #endif
        #if VOICE
        if personal {
            for event in [NSWorkspace.willSleepNotification, NSWorkspace.screensDidSleepNotification,
                          NSWorkspace.sessionDidResignActiveNotification] {
                NSWorkspace.shared.notificationCenter.addObserver(self,selector:#selector(endVoice(_:)),name:event,object:nil)
            }
        }
        #endif
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.contentMinSize = NSSize(width: 480,height: 480)
        window.contentView = web
        window.center()
        #if !SMOKE && !PHONE_TRIAL
        window.setFrameAutosaveName(window.title)
        #endif
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        #if PHONE_TRIAL
        #if !PHONE_TEST
        for event in [NSWorkspace.willSleepNotification, NSWorkspace.screensDidSleepNotification,
                      NSWorkspace.sessionDidResignActiveNotification] {
            NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(endPhoneTrial(_:)), name: event, object: nil)
        }
        DistributedNotificationCenter.default().addObserver(self, selector: #selector(endPhoneTrial(_:)),
            name: Notification.Name("com.apple.screenIsLocked"), object: nil)
        #endif
        // The temporary launcher owns the node. Never open Application
        // Support or pass a workspace credential in a command argument.
        guard let line = readLine(strippingNewline: false) else { exit(1) }
        load(Data(line.utf8))
        DispatchQueue.global().async {
            #if PHONE_TEST
            if readLine() == "end" {
                DispatchQueue.main.async { self.exercisePhone(ending: true) }
            }
            #endif
            while readLine() != nil {}
            DispatchQueue.main.async { NSApp.terminate(nil) }
        }
        #else
        do { try start() } catch { failed() }
        #endif
    }

    #if PHONE_TRIAL && !PHONE_TEST
    @objc private func endPhoneTrial(_ notification: Notification) { NSApp.terminate(nil) }
    #endif

    private var workspaceFolder: String {
        #if DAILY
        return "Planetary/Daily Public/Personal Node"
        #else
        return personal ? "Planetary/Personal Node" : "Planetary/Mac Preview"
        #endif
    }

    private func start() throws {
        #if SMOKE
        var home = URL(fileURLWithPath: CommandLine.arguments[1]).resolvingSymlinksInPath()
        if primary != nil { home.appendPathComponent("rehearsal") }
        #else
        let home = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                              appropriateFor: nil, create: true)
            .appendingPathComponent(workspaceFolder)
        #endif
        let root = Bundle.main.resourceURL!.appendingPathComponent("local")
        let ready = Pipe()
        child.currentDirectoryURL = root
        child.executableURL = Bundle.main.bundleURL.appendingPathComponent("Contents/Helpers/node")
        child.arguments = ["--experimental-transform-types","macos/owner.mjs"]
        if personal { child.arguments?.append("--personal") }
        #if DAILY
        child.arguments?.append("--daily")
        #endif
        var models = home.appendingPathComponent("models")
        #if !SMOKE && !DAILY
        if personal && !FileManager.default.fileExists(atPath: models.path) {
            models = home.deletingLastPathComponent().appendingPathComponent("Mac Preview/models")
        }
        #endif
        var environment = ["HOME": NSHomeDirectory(), "PATH": "/usr/bin:/bin:/usr/sbin:/sbin",
                           "TMPDIR": NSTemporaryDirectory(), "PLANETARY_RUNTIME": home.path,
                           "PLANETARY_MODELS": models.resolvingSymlinksInPath().path]
        contributor = home.appendingPathComponent("workspace/contributor.html")
        // Only operator-prepared local resources. Never pass through provider keys or Node flags.
        #if !SMOKE && !DAILY
        for key in ["RESONANCE_CHECKOUT","RESONANCE_DEPENDENCIES","PLANETARY_PERSONAL_SERVER"] {
            environment[key] = ProcessInfo.processInfo.environment[key]
        }
        if environment["RESONANCE_CHECKOUT"] == nil && environment["RESONANCE_DEPENDENCIES"] == nil {
            let network = home.deletingLastPathComponent().appendingPathComponent("Local Network")
            environment["RESONANCE_CHECKOUT"] = network.appendingPathComponent("checkout").path
            environment["RESONANCE_DEPENDENCIES"] = network.appendingPathComponent("dependencies").path
        }
        #endif
        child.environment = environment
        child.standardInput = lifetime
        child.standardOutput = ready
        child.standardError = FileHandle.nullDevice
        child.terminationHandler = { [weak self] _ in
            DispatchQueue.main.async { self?.failed() }
        }
        try child.run()
        DispatchQueue.global().async {
            let bytes = ready.fileHandleForReading.availableData
            DispatchQueue.main.async { self.load(bytes) }
        }
        DispatchQueue.main.asyncAfter(deadline: .now()+15) { if self.port == nil { self.failed() } }
    }

    private func load(_ bytes: Data) {
        #if !PHONE_TRIAL
        guard !stopping, child.isRunning else { return }
        #endif
        guard let line = String(data: bytes, encoding: .utf8),
              line.wholeMatch(of: #/http:\/\/127\.0\.0\.1:[0-9]{1,5}\/objectives#[a-f0-9]{64}\n/#) != nil,
              let url = URL(string: String(line.dropLast())), let number = url.port, (1...65535).contains(number)
        else { failed(); return }
        port = number
        entry = url
        web.load(URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData))
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        #if VOICE
        voice.stop()
        #endif
        #if PHONE_TRIAL
        NSApp.terminate(nil)
        return false
        #else
        if let primary {
            shutdown()
            primary.rehearsal = nil
            return true
        }
        sender.orderOut(nil)
        return false
        #endif
    }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showNode()
        return true
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
    #if DAILY && !PHONE_TRIAL
    // Ask only about work that can be lost. Never copy a draft or tokens
    // across the WebKit bridge or into the system restoration database.
    private var quitCheck: UUID?
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard !stopping, let web, local(web.url) else { return .terminateNow }
        if quitCheck != nil { return .terminateLater }
        let token = UUID()
        quitCheck = token
        func finish(_ unfinished: Bool?) {
            guard self.quitCheck == token else { return }
            self.quitCheck = nil
            if unfinished == false { sender.reply(toApplicationShouldTerminate: true); return }
            #if SMOKE
            print("Unexpected unfinished work during smoke test")
            exit(1)
            #else
            self.showNode()
            let alert = NSAlert()
            alert.messageText = unfinished == true ? "Quit with unfinished work?" : "Planetary couldn’t check for unfinished work."
            alert.informativeText = "Unsent messages and work in progress may be lost. Closing the window instead keeps this workspace running."
            alert.addButton(withTitle: "Keep working")
            alert.addButton(withTitle: "Quit anyway")
            sender.reply(toApplicationShouldTerminate: alert.runModal() == .alertSecondButtonReturn)
            #endif
        }
        web.evaluateJavaScript("document.getElementById('shell')?.dataset.unfinished === 'yes'") { result, _ in
            finish(result as? Bool)
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { finish(nil) }
        return .terminateLater
    }
    #endif
    func applicationWillTerminate(_ notification: Notification) {
        rehearsal?.shutdown()
        shutdown()
    }
    private func shutdown() {
        #if VOICE
        voice.stop()
        #endif
        stopping = true
        web.configuration.userContentController.removeAllScriptMessageHandlers()
        lifetime.fileHandleForWriting.closeFile()
        if child.isRunning {
            for _ in 0..<40 where child.isRunning { Thread.sleep(forTimeInterval: 0.05) }
            if child.isRunning { child.terminate() }
        }
    }

    private func failed() {
        guard !stopping else { return }
        stopping = true
        web?.isHidden = true
        #if SMOKE
        fatalError("Mac preview failed to open the fictional workspace")
        #else
        let alert = NSAlert()
        alert.messageText = "Planetary couldn’t open your local workspace"
        alert.informativeText = "Close any other copy and reopen Planetary. If the problem continues, keep the data folder intact for recovery."
        alert.runModal()
        if primary != nil { window.performClose(nil) }
        else { NSApp.terminate(nil) }
        #endif
    }

    private func local(_ url: URL?) -> Bool {
        guard let url, let port else { return false }
        return url.scheme == "http" && url.host == "127.0.0.1" && url.port == port &&
               url.user == nil && url.password == nil && url.path == "/objectives" && url.query == nil
    }

    static func guestCandidate(_ url: URL, owner: URL) -> Bool {
        guard let number = url.port, (1024...65535).contains(number),
              number != owner.port, url.fragment != owner.fragment else { return false }
        return url.absoluteString.wholeMatch(of: #/http:\/\/127\.0\.0\.1:[0-9]{1,5}\/#[a-f0-9]{64}/#) != nil
    }

    private func openGuest(_ url: URL) async {
        guard personal, let entry, let key = entry.fragment, Self.guestCandidate(url, owner: entry),
              let endpoint = URL(string: "/api/guest-link", relativeTo: entry)?.absoluteURL else { return }
        // Verify this exact pending grant with our own child. Never send
        // the owner key to the guest origin or inherit its browser session.
        var request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 3)
        request.setValue("Bearer "+key, forHTTPHeaderField: "Authorization")
        request.setValue(url.absoluteString, forHTTPHeaderField: "X-Planetary-Guest")
        let session = URLSession(configuration: .ephemeral)
        defer { session.invalidateAndCancel() }
        guard let (_, response) = try? await session.data(for: request),
              response.url == endpoint, (response as? HTTPURLResponse)?.statusCode == 204,
              !stopping, child.isRunning, local(web.url), self.entry == entry else { return }
        #if SMOKE
        handoffs += 1
        #else
        NSWorkspace.shared.open(url)
        #endif
    }

    static func repositorySource(_ url: URL) -> Bool {
        url.absoluteString.wholeMatch(of: #/https:\/\/github\.com\/Planetary-e\/planetary\/(pull\/[1-9][0-9]{0,15}|commit\/[0-9a-f]{40})/#) != nil
    }

    // Only the owner's window can request these HTTPS destinations.
    func browser(_ url: URL, login: Bool) {
        guard url.scheme == "https", url.port == nil, url.user == nil, url.password == nil,
              url.fragment == nil else { return }
        if login {
            guard url.host == "auth.openai.com", url.path == "/api/accounts/authorize",
                  let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
                  let redirects = parts.queryItems?.filter({ $0.name == "redirect_uri" }), redirects.count == 1,
                  let address = redirects.first?.value,
                  address.wholeMatch(of: #/http:\/\/127\.0\.0\.1:[0-9]{1,5}\/auth\/callback/#) != nil else { return }
        } else if url.absoluteString != "https://chatgpt.com/settings/usage" { return }
        #if SMOKE
        handoffs += 1
        #else
        NSWorkspace.shared.open(url)
        #endif
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        #if !PHONE_TRIAL
        guard message.frameInfo.isMainFrame, local(message.frameInfo.request.url), local(web.url),
              let link = message.body as? String, let url = URL(string: link) else { return }
        #if DAILY && SMOKE
        if message.name == "testFilePicker", CommandLine.arguments[2] == "daily-restore" {
            // Opening the chooser needs a fresh click after the asynchronous setup.
            web.evaluateJavaScript("document.querySelector('input[name=file]').click()")
            return
        }
        #endif
        if message.name == "planetaryContributor" {
            guard link == "reveal", let contributor, FileManager.default.fileExists(atPath: contributor.path) else { return }
            #if !SMOKE
            NSWorkspace.shared.activateFileViewerSelecting([contributor])
            #endif
            return
        }
        guard message.name == "planetarySignIn" else { return }
        browser(url, login: true)
        #endif
    }

    func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        #if PHONE_TRIAL
        decisionHandler(local(url) && action.targetFrame?.isMainFrame == true ? .allow : .cancel)
        #else
        if local(url), action.targetFrame?.isMainFrame == true {
            decisionHandler(.allow)
        } else if action.shouldPerformDownload, local(view.url), url.absoluteString.hasPrefix("blob:http://127.0.0.1:\(port ?? 0)/") {
            decisionHandler(.download)
        } else {
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated, action.sourceFrame.isMainFrame, local(view.url) {
                if personal && Self.repositorySource(url) {
                    #if !SMOKE
                    NSWorkspace.shared.open(url)
                    #endif
                    return
                }
                if url.scheme == "http" {
                    Task { await self.openGuest(url) }
                } else {
                    browser(url, login: url.host == "auth.openai.com")
                }
            }
        }
        #endif
    }

    func webView(_ view: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
                  completionHandler: @escaping (URL?) -> Void) {
        #if DAILY && SMOKE
        if CommandLine.arguments[2] == "daily" {
            precondition(suggestedFilename.hasSuffix(".planetary"))
            completionHandler(backupFixture)
            return
        }
        #endif
        let panel = NSSavePanel()
        let datedCopy = suggestedFilename.range(of: #"^planetary-[0-9T.Z-]{10,32}\.planetary$"#, options: .regularExpression) != nil
        panel.nameFieldStringValue = datedCopy || ["follow-up-method.json", "planetary-tool.html", "planetary-app.json", "planetary-skill.json", "test-request.eml"].contains(suggestedFilename) ? suggestedFilename :
            (suggestedFilename.hasSuffix(".txt") ? "planetary-objective.txt" : "backup.planetary")
        panel.beginSheetModal(for: window) { answer in completionHandler(answer == .OK ? panel.url : nil) }
    }
    func webView(_ view: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping ([URL]?) -> Void) {
        guard local(view.url), frame.isMainFrame else { completionHandler(nil); return }
        #if PHONE_TRIAL
        completionHandler(nil)
        #else
        #if DAILY && SMOKE
        if CommandLine.arguments[2] == "daily-restore" {
            completionHandler([backupFixture])
            return
        }
        #endif
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.beginSheetModal(for: window) { answer in completionHandler(answer == .OK ? panel.urls : nil) }
        #endif
    }
    func webView(_ view: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (Bool) -> Void) {
        guard local(view.url), frame.isMainFrame else { completionHandler(false); return }
        #if DAILY && SMOKE
        if CommandLine.arguments[2] == "daily-restore" {
            completionHandler(message.contains("Restore this snapshot?") &&
                              message.contains("Projects to restore: 1 ·") && message.contains("Paused tools: 0"))
            return
        }
        #endif
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: "Cancel")
        alert.addButton(withTitle: "Continue")
        alert.beginSheetModal(for: window) { result in completionHandler(result == .alertSecondButtonReturn) }
    }
    func webViewWebContentProcessDidTerminate(_ view: WKWebView) {
        #if VOICE
        voice.stop()
        #endif
        guard !stopping, child.isRunning, let entry else { return }
        view.load(URLRequest(url: entry, cachePolicy: .reloadIgnoringLocalCacheData))
    }
    func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { failed() }
    }
    func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
        #if PHONE_TEST
        if local(view.url) { exercisePhone(ending: false) }
        #endif
        #if SMOKE
        if CommandLine.arguments[2] == "windows" {
            if let primary {
                primary.openRehearsal()
                precondition(primary.rehearsal === self && primary.port != port && primary.personal && !personal)
                precondition(primary.web.configuration.websiteDataStore !== web.configuration.websiteDataStore)
                window.performClose(nil)
                precondition(primary.rehearsal == nil && primary.child.isRunning && !child.isRunning)
                print("PASS · one app, independent windows, closing rehearsal keeps personal node running")
                NSApp.terminate(nil)
            } else { openRehearsal() }
        } else { smoke() }
        #endif
    }
}

// Accept bytes selected in the owner's window. Never accept a path or URL
// from the web view. Only the text layer is examined, without following links.
extension Planetary: WKScriptMessageHandlerWithReply {
    nonisolated static func recognize(_ bytes: Data) -> String? {
        guard bytes.count <= 4_200_000, bytes.starts(with: [0xff, 0xd8, 0xff]),
              let source = CGImageSourceCreateWithData(bytes as CFData, nil),
              CGImageSourceGetCount(source) == 1,
              let info = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
              let w = info[kCGImagePropertyPixelWidth] as? Int, (1...1600).contains(w),
              let h = info[kCGImagePropertyPixelHeight] as? Int, (1...1600).contains(h) else { return nil }
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.automaticallyDetectsLanguage = true
        do {
            try VNImageRequestHandler(data: bytes, options: [:]).perform([request])
            let text = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
            return text.isEmpty ? nil : text
        } catch { return nil }
    }

    nonisolated static func extractPDF(_ bytes: Data) -> String? {
        guard bytes.count <= 4 * 1024 * 1024, bytes.starts(with: "%PDF-".utf8),
              let document = PDFDocument(data: bytes), !document.isLocked,
              (1...80).contains(document.pageCount) else { return nil }
        var result = ""
        for index in 0..<document.pageCount {
            guard let page = document.page(at: index), page.numberOfCharacters < 100000 else { return nil }
            let text = page.string ?? ""
            if !text.isEmpty { result += "[Page \(index+1)]\n" + text + "\n" }
            if result.utf8.count > 262144 { return nil }
        }
        return result.isEmpty ? nil : result
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        #if VOICE
        if message.name == "planetaryVoice" {
            guard personal, !stopping, message.webView === web, message.frameInfo.isMainFrame,
                  local(message.frameInfo.request.url), local(web.url),
                  let command = message.body as? [String:String] else { replyHandler(nil,"Inactive window"); return }
            guard window.isKeyWindow, NSApp.isActive else {
                voice.stop()
                replyHandler(["state":"idle"],nil)
                return
            }
            replyHandler(voice.command(command),nil)
            return
        }
        #endif
        let image = message.name == "planetaryOCR"
        guard (image || message.name == "planetaryPDF"), message.frameInfo.isMainFrame,
              local(message.frameInfo.request.url), local(web.url),
              let encoded = message.body as? String, encoded.utf8.count <= 5600000,
              let bytes = Data(base64Encoded: encoded) else { replyHandler(nil,"Invalid file"); return }
        Task {
            let text = await Task.detached { image ? Self.recognize(bytes) : Self.extractPDF(bytes) }.value
            replyHandler(text, text == nil ? "No usable text layer" : nil)
        }
    }
}
