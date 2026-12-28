#if targetEnvironment(simulator) || PHONE_CONTROLLER
import SwiftUI

// The older source and project trials use a Mac signing worker and a
// container bridge. The agent trial uses device-generated keys and native TLS.
#if !PHONE_CONTROLLER
private struct Transmission: Encodable {
    let id: UUID
    let packet: ReviewPacket
}
#endif

// Invalidation hint for the temporary container bridge. This can only hide
// a view. The Mac rechecks permission and revision for every request.
@MainActor private func stillVisible(_ project: ProjectView) -> Bool {
    #if PHONE_CONTROLLER && !AGENT_TEST
    return PhoneChannel.shared.valid
    #else
    let path = URL(filePath: NSHomeDirectory()).appending(path: "tmp/visible-scope")
    guard let value = try? String(contentsOf: path, encoding: .utf8) else { return false }
    #if AGENT_TEST
    // The test runner only signals revocation. Companion pins the scope
    // returned by the authenticated Mac.
    return value == "ready"
    #else
    return UUID(uuidString: value) == project.scope
    #endif
    #endif
}

@MainActor private func exchange(_ id: UUID, _ packet: ReviewPacket) async throws -> Data {
        #if PHONE_CONTROLLER
        return try await PhoneChannel.shared.request(JSONEncoder().encode(packet))
        #else
        let folder = URL(filePath: NSHomeDirectory()).appending(path: "tmp")
        let input = folder.appending(path: "request.json")
        let reply = folder.appending(path: id.uuidString + ".json")
        try JSONEncoder().encode(Transmission(id: id, packet: packet)).write(to: input, options: .atomic)
        for _ in 0..<160 {
            try await Task.sleep(for: .milliseconds(75))
            if FileManager.default.fileExists(atPath: reply.path) {
                let data = try Data(contentsOf: reply)
                try? FileManager.default.removeItem(at: reply)
                return data
            }
        }
        throw ReviewFailure.unavailable
        #endif
}

#if targetEnvironment(simulator)
struct DevelopmentView: View {
    @Environment(\.scenePhase) private var phase
    @State private var client = Companion(development: true)
    @State private var draft = ""
    @State private var busy = false
    @State private var started = false
    @State private var failed = false
    @FocusState private var typing: Bool
    private let green = Color(red: 0.08, green: 0.39, blue: 0.27)
    init(workspace: Bool = false) {
        _client = State(initialValue: Companion(development: true, workspace: workspace))
    }

    private func send(_ action: OwnerChoice) async {
        guard !busy, phase == .active else { return }
        busy = true
        failed = false
        typing = false
        defer { busy = false }
        do {
            let (id, packet) = try client.begin(action)
            let data = try await exchange(id, packet)
            guard phase == .active else { throw ReviewFailure.unavailable }
            try client.receive(data, ticket: id)
            #if PHONE_CONTROLLER
            guard client.project?.agent != nil else { throw ReviewFailure.unavailable }
            #endif
            guard let project = client.project, stillVisible(project) else { throw ReviewFailure.unavailable }
            if case .develop = action { draft = "" }
        } catch {
            client.lock()
            failed = true
        }
    }

    private func controls(_ review: SourceReview) -> some View {
        VStack(alignment: .leading, spacing: 15) {
            if !review.request.isEmpty {
                Text(review.request).padding(14).background(.quaternary, in: RoundedRectangle(cornerRadius: 18))
                    .frame(maxWidth: .infinity, alignment: .trailing)
            }
            Text(review.message)
            if !review.diff.isEmpty {
                Label("web/mac-workspace.tsx", systemImage: "doc.text")
                    .font(.subheadline.weight(.semibold))
                ForEach(review.diff.components(separatedBy: "\n").filter {
                    ($0.hasPrefix("+") || $0.hasPrefix("-")) && !$0.hasPrefix("+++") && !$0.hasPrefix("---")
                }, id: \.self) { line in
                    let added = line.hasPrefix("+")
                    Text(String(line.prefix(1)) + " " + line.dropFirst().trimmingCharacters(in: .whitespaces))
                        .font(.system(.footnote, design: .monospaced))
                        .frame(maxWidth: .infinity, alignment: .leading).padding(10)
                        .background((added ? Color.green : Color.red).opacity(0.13), in: RoundedRectangle(cornerRadius: 10))
                }
                DisclosureGroup("Full patch") {
                    Text(review.diff).font(.system(.caption, design: .monospaced)).textSelection(.enabled)
                }
            }
            HStack {
                if review.status == "review" {
                    Button("Apply to test copy") { Task { await send(.apply) } }.buttonStyle(.borderedProminent)
                    Button("Discard") { Task { await send(.discard) } }
                } else if review.status == "applied" {
                    Button("Undo change") { Task { await send(.undo) } }.buttonStyle(.bordered)
                } else if review.status == "clarify" || review.status == "found" {
                    Button("Go back") { Task { await send(.discard) } }
                }
            }
        }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Label("Mac test copy · Public source", systemImage: "macbook").font(.subheadline).foregroundStyle(.secondary)
                    if let review = client.project?.development {
                        controls(review)
                    } else if busy {
                        ProgressView("Checking with your Mac…")
                    } else {
                        Text(failed ? "No current result. Check the Mac before retrying." : "Refresh to review the latest change.")
                        Button("Refresh") { Task { await send(.refresh) } }
                    }
                }.frame(maxWidth: .infinity, alignment: .leading).padding()
            }
            .navigationTitle("Planetary").navigationBarTitleDisplayMode(.inline)
            .safeAreaInset(edge: .bottom) {
                HStack {
                    TextField("Find or change a label", text: $draft, axis: .vertical)
                        .focused($typing).lineLimit(1...4).textFieldStyle(.roundedBorder)
                    Button { Task { await send(.develop(draft.trimmingCharacters(in: .whitespacesAndNewlines))) } }
                        label: { Image(systemName: "arrow.up.circle.fill").font(.largeTitle) }
                        .accessibilityLabel("Check change")
                        .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || draft.utf16.count > 200)
                }.padding().background(.bar).disabled(busy || client.project == nil)
            }
        }
        .tint(green)
        .onChange(of: phase) { _, value in
            if value != .active { client.lock(); draft = "" }
        }
        .task(id: phase) {
            guard phase == .active else { return }
            if !started {
                started = true
                await send(.refresh)
                #if PROJECT_EXERCISE
                if CommandLine.arguments.contains("--return-phone") {
                    await send(.develop("Change “New project” to “Start a project”"))
                    guard client.project?.development?.status == "review" else { return }
                    await send(.discard)
                    if client.project?.development?.status == "stopped" { traceStep("discard seen") }
                }
                #endif
                #if PHONE_EXERCISE
                if CommandLine.arguments.contains("--exercise") {
                    await send(.develop("Find “project”"))
                    await send(.develop("Change “New project” to “Start a project”"))
                }
                if CommandLine.arguments.contains("--resume-exercise"),
                   client.project?.development?.request == "Change “New project” to “Start a project”" {
                    await send(.apply)
                    await send(.refresh)
                    await send(.undo)
                    await send(.refresh)
                }
                #endif
            }
            while !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(250))
                if let project = client.project, !stillVisible(project) {
                    client.lock()
                    draft = ""
                    failed = true
                    traceStep("scope cleared")
                }
                client.expire()
            }
        }
    }
}
#endif

#endif
#if targetEnvironment(simulator) || PHONE_CONTROLLER
struct HostedProject: View {
    @Environment(\.scenePhase) private var phase
    @State private var client = Companion(workspace: true)
    @State private var display: ProjectView?
    @State private var question = ""
    @State private var busy = false
    @State private var visible = false
    @State private var reviewing = false
    @State private var failed = false
    @State private var generation = UUID()

    // Only keep completed exchanges that this screen has actually shown.
    // Never ask the host for older messages or extend a projection’s lifetime.
    @State private var previous: [VisibleReply] = []

    private func hide() {
        question = ""
        previous.removeAll()
        client.lock()
        generation = UUID()
        display = nil
        busy = false
    }

    @discardableResult private func send(_ choice: OwnerChoice) async -> Bool {
        guard !Task.isCancelled, visible, phase == .active, !busy else { return false }
        let current = generation
        busy = true
        failed = false
        defer { if current == generation { busy = false } }
        do {
            let last = client.completedReply
            let (id, packet) = try client.begin(choice)
            let data = try await exchange(id, packet)
            guard visible, phase == .active, generation == current else { return false }
            try client.receive(data, ticket: id)
            #if PHONE_CONTROLLER
            guard client.project?.agent != nil else { throw ReviewFailure.unavailable }
            #endif
            guard let project = client.project, stillVisible(project) else { throw ReviewFailure.unavailable }
            if case .ask = choice, let last, !last.expired() {
                previous = Array((previous + [last]).suffix(8))
            }
            traceStep("display response")
            display = client.project
            return true
        } catch {
            traceStep("request failed \(type(of: error))")
            if current == generation { hide(); failed = true }
            return false
        }
    }

    private func edit(_ edit: ProjectEdit) async -> Bool {
        switch edit {
        case .outcome(let text): await send(.confirm(text))
        case .add(let text): await send(.add(text))
        case .record(let text): await send(.record(text))
        case .toggle(let task): await send(.toggle(task))
        }
    }

    @ViewBuilder private func messages(_ agent: MacAgentView) -> some View {
        if !agent.message.isEmpty { OwnerMessage(text: agent.message) }
        if !agent.answer.isEmpty {
            HStack(alignment: .top, spacing: 10) {
                PlanetMark(size: 26).foregroundStyle(Color.planet)
                Text(agent.answer).lineSpacing(4).frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    private func conversation(_ row: ProjectView, _ agent: MacAgentView) -> some View {
        let working = agent.phase == "working"
        let text = question.trimmingCharacters(in: .whitespacesAndNewlines)
        return ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    VStack(alignment: .leading, spacing: 6) {
                        if (previous.first?.agent.message ?? agent.message) != row.goal {
                            Text(row.goal).font(.title3.bold())
                        }
                        #if PROJECT_EXERCISE
                        Label("Test replies · No ChatGPT usage", systemImage: "lock")
                            .font(.footnote).foregroundStyle(.secondary)
                        #else
                        Text("ChatGPT receives messages and recent context. Fictional work only.")
                            .font(.footnote).foregroundStyle(.secondary)
                        #endif
                    }
                    Divider()
                    ForEach(previous) { turn in messages(turn.agent) }
                    messages(agent)
                    switch agent.phase {
                    case "working":
                        HStack { ProgressView(); Text("Working on your Mac…").foregroundStyle(.secondary) }
                    case "ready":
                        Button("Send this goal to ChatGPT", systemImage: "arrow.up.circle") {
                            Task { await send(.ask(row.goal)) }
                        }.buttonStyle(.bordered).disabled(busy || row.goal.utf8.count > 1500)
                    case "stopped": Text("Stopped. Check the Mac before sending again.")
                    case "failed": Text("No reply available. Check the project and ChatGPT connection on your Mac.")
                    case "paused": Text("Review the next step on your Mac.")
                    default: EmptyView()
                    }
                    Color.clear.frame(height: 1).id("end")
                }.frame(maxWidth: .infinity, alignment: .leading).padding(20)
            }
            .scrollDismissesKeyboard(.interactively)
            .onChange(of: agent.message) { _, _ in proxy.scrollTo("end", anchor: .bottom) }
            .onChange(of: agent.answer) { _, _ in proxy.scrollTo("end", anchor: .bottom) }
        }
        .safeAreaInset(edge: .bottom) {
            ProjectComposer(text: $question, placeholder: "Message Planetary", action: working ? "Stop" : "Send",
                symbol: "arrow.up", enabled: !busy && (working || valid(text, limit: 600) && text.utf8.count <= 1500),
                stopping: working, limit: 600) {
                let draft = question
                Task {
                    if working { await send(.stopAgent) }
                    else if await send(.ask(text)), question == draft { question = "" }
                }
            }
        }
    }

    var body: some View {
        ZStack {
            if let row = display, let agent = row.agent {
                conversation(row, agent)
            } else if let row = display, let check = row.check, let journal = row.journal {
                ProjectPage(goal: row.goal, criterion: row.criterion, editable: row.editable,
                            tasks: row.tasks, entries: journal, save: edit) {
                    Section("On the Mac") {
                        Text(check.message)
                        if check.phase == "running" {
                            Button("Stop check", role: .destructive) { Task { await send(.stopCheck) } }
                        } else {
                            Button("Check public source") { Task { await send(.checkSource) } }
                        }
                        Button("Review or change a label") { reviewing = true }
                    }
                }
                .disabled(busy)
            } else if busy {
                ProgressView("Opening Mac project…")
            } else {
                ContentUnavailableView {
                    Label(failed ? "Mac session unavailable" : "Refresh the project", systemImage: "macbook")
                } description: {
                    Text("Choose a project and allow iPhone control on the Mac. For a new session, go back and open the Mac project again. No edits are queued.")
                } actions: { Button("Reconnect") { Task { await send(.refresh) } } }
            }
        }
        .navigationTitle(display?.agent == nil ? "On your Mac" : "Mac · ChatGPT").navigationBarTitleDisplayMode(.inline)
        .toolbar { Button("Refresh", systemImage: "arrow.clockwise") { Task { await send(.refresh) } }.disabled(busy) }
        .sheet(isPresented: $reviewing, onDismiss: {
            Task { await send(.refresh) }
        }) {
            #if targetEnvironment(simulator)
            DevelopmentView(workspace: true)
            #endif
        }
        .onDisappear { traceStep("host left"); visible = false; hide() }
        .onChange(of: phase) { _, value in if value != .active { hide() } }
        .task(id: phase) { [phase] in
            guard !Task.isCancelled, phase == .active else { return }
            traceStep("host opens")
            visible = true
            await send(.refresh)
            #if PROJECT_EXERCISE
            if CommandLine.arguments.contains("--agent-test"), let row = display, row.agent?.phase == "ready" {
                for text in [row.goal, "Add the install steps."] {
                    guard await send(.ask(text)) else { return }
                    while display?.agent?.phase == "working" {
                        try? await Task.sleep(for: .milliseconds(500))
                        guard await send(.refresh) else { return }
                    }
                    guard display?.agent?.phase == "complete", display?.agent?.message == text else { return }
                }
                guard display?.agent?.answer.contains("install steps") == true,
                      previous.count == 1, previous.first?.agent.message == row.goal else { return }
                traceStep("follow-up received")
                try? await Task.sleep(for: .seconds(2))
                guard await send(.ask("Stop this one.")), await send(.stopAgent),
                      display?.agent?.phase == "stopped" else { return }
                traceStep("agent stopped")
            } else if CommandLine.arguments.contains("--seed-phone") {
                guard await edit(.outcome("Review the public workspace")),
                      await edit(.add("Check syntax")),
                      await edit(.record("Mac-only note 325")),
                      await send(.checkSource), await send(.stopCheck) else { return }
                await send(.checkSource)
            }
            if CommandLine.arguments.contains("--return-phone"),
               let task = display?.tasks.first, display?.journal == ["Mac-only note 325"],
               display?.check?.phase == "complete" {
                try? await Task.sleep(for: .seconds(2))
                if await edit(.toggle(task)) { reviewing = true }
            }
            #endif
            var ticks = 0
            while visible && !Task.isCancelled {
                do { try await Task.sleep(for: .milliseconds(250)) } catch { return }
                ticks += 1
                if !previous.isEmpty { previous.removeAll { $0.expired() } }
                if let row = display, !stillVisible(row) {
                    hide()
                    failed = true
                    if previous.isEmpty && display == nil && question.isEmpty { traceStep("scope cleared") }
                    #if AGENT_TEST
                    do {
                        _ = try await PhoneChannel.shared.request(JSONEncoder().encode(ReviewPacket(kind: "refresh")))
                        traceStep("unexpected read")
                    } catch { traceStep("revoked read denied") }
                    #endif
                }
                if busy || reviewing { continue }
                client.expire()
                if client.project == nil && display != nil { hide() }
                #if PHONE_CONTROLLER && !AGENT_TEST
                if display?.agent != nil && ticks % 16 == 0 { await send(.refresh); continue }
                #else
                if let row = display, let agent = row.agent, ticks % 12 == 0,
                   agent.phase == "working" || row.expires - milliseconds() < 12_000 {
                    await send(.refresh)
                }
                #endif
                if display?.check?.phase == "running" && ticks % 4 == 0 { await send(.refresh) }
            }
        }
    }
}
#endif
