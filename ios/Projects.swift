import SwiftUI

#if PROJECT_EXERCISE
@MainActor func traceStep(_ value: String) {
    let path = URL(filePath: NSHomeDirectory()).appending(path: "tmp/events")
    var data = (try? Data(contentsOf: path)) ?? Data()
    data.append(Data((value + "\n").utf8))
    try? data.write(to: path, options: .atomic)
}
#else
func traceStep(_ value: String) {}
#endif

private enum Location: Hashable {
    case phone(UUID)
    #if targetEnvironment(simulator) || PHONE_CONTROLLER
    case mac
    #endif
}

struct Projects: View {
    @Environment(\.scenePhase) private var phase
    @State private var rows: [PhoneProject] = []
    @State private var selected: Location?
    @State private var creating = false
    @State private var goal = ""
    @State private var failed = false
    @State private var started = false
    #if targetEnvironment(simulator)
    @State private var macReady = false
    #endif
    private let store = PhoneStore.device

    private func reload() {
        do { rows = try store.read(); failed = false }
        catch { rows = []; failed = true }
    }
    private func create() {
        do {
            let item = try store.create(goal.trimmingCharacters(in: .whitespacesAndNewlines))
            goal = ""
            creating = false
            reload()
            selected = .phone(item.id)
        } catch { failed = true }
    }

    var body: some View {
        ZStack {
            if let selected {
                NavigationStack {
                    Group {
                        switch selected {
                        case .phone(let id): LocalProject(id: id)
                        #if PHONE_CONTROLLER && !AGENT_TEST
                        case .mac: MacEnrollment()
                        #elseif targetEnvironment(simulator)
                        case .mac: HostedProject()
                        #endif
                        }
                    }
                    .toolbar {
                        ToolbarItem(placement: .topBarLeading) {
                            Button("Projects", systemImage: "chevron.left") {
                                self.selected = nil
                                reload()
                            }
                        }
                    }
                }
            } else {
                projectList
            }
        }
        .tint(Color(red: 0.1, green: 0.41, blue: 0.29))
        .privacySensitive()
        .overlay { if phase != .active { Color(uiColor: .systemBackground).ignoresSafeArea() } }
        .onChange(of: phase) { _, value in
            traceStep("phase \(value)")
            if value == .active { reload() }
            else if value == .background { rows = []; creating = false; goal = ""; selected = nil }
        }
        #if PROJECT_EXERCISE && targetEnvironment(simulator)
        .task(id: phase) {
            guard phase == .active, !started else { return }
            do {
                if CommandLine.arguments.contains("--seed-phone"), try store.read().isEmpty {
                    #if AGENT_TEST
                    _ = try PhoneChannel.shared.offer()
                    #endif
                    let one = try store.create("Prepare developer outreach")
                    let two = try store.edit(one, .outcome("A helpful public example"))
                    let three = try store.edit(two, .add("Check the contribution guide"))
                    _ = try store.edit(three, .record("Phone-only note 784"))
                    _ = try store.create("Read the release notes")
                }
                reload()
                guard rows.count == 2, rows.last?.journal == ["Phone-only note 784"] else { return }
                let ready = URL(filePath: NSHomeDirectory()).appending(path: "tmp/continue-test")
                while !FileManager.default.fileExists(atPath: ready.path) {
                    try await Task.sleep(for: .milliseconds(100))
                }
                try Task.checkCancellation()
                started = true
                if CommandLine.arguments.contains("--offline-phone"), let row = rows.last, let task = row.tasks.first {
                    _ = try store.edit(row, .toggle(task))
                    reload()
                    selected = .phone(row.id)
                } else {
                    for _ in 0..<20 where !macReady { try await Task.sleep(for: .milliseconds(100)) }
                    guard macReady else { traceStep("no Mac grant"); return }
                    traceStep("opening mac")
                    #if AGENT_TEST
                    _ = try PhoneChannel.shared.review()
                    PhoneChannel.shared.confirm()
                    #endif
                    selected = .mac
                }
            } catch is CancellationError {} catch { failed = true }
        }
        #endif
    }

    private var projectList: some View {
        NavigationStack {
            List {
                Section {
                    Button { creating = true } label: {
                        Label("New project on iPhone", systemImage: "plus.circle.fill").font(.headline)
                    }.disabled(failed || rows.count >= 64)
                } header: {
                    Text("Projects").font(.title2.bold()).textCase(nil).foregroundStyle(.primary)
                } footer: {
                    Text("Use public or fictional material only. Projects on this iPhone have no backup.")
                }
                #if PHONE_CONTROLLER && !AGENT_TEST
                Section("On your Mac") {
                    Button { selected = .mac } label: {
                        Label("Connect to a Mac project", systemImage: "macbook")
                    }
                    Text("Your Mac runs the agent and keeps the conversation.").font(.footnote)
                }
                #elseif targetEnvironment(simulator)
                if CommandLine.arguments.contains("--workspace") {
                    Section {
                        Button { selected = .mac } label: {
                            Label {
                                Text("Open Mac project").font(.headline)
                                Text(macReady ? "Ready on your Mac" : "Choose a project and allow control on your Mac")
                                    .font(.subheadline).foregroundStyle(Color(uiColor: .label).opacity(0.7))
                            } icon: { Image(systemName: "macbook") }
                        }
                        .disabled(!macReady)
                        .task(id: phase) {
                            guard phase == .active else { macReady = false; return }
                            let marker = URL(filePath: NSHomeDirectory()).appending(path: "tmp/visible-scope")
                            while !Task.isCancelled {
                                macReady = FileManager.default.fileExists(atPath: marker.path)
                                try? await Task.sleep(for: .milliseconds(500))
                            }
                        }
                    } header: { Text("On your Mac") }
                }
                #endif
                Section("On this iPhone") {
                    if failed {
                        Text("Couldn’t open local projects. Existing files are unchanged.")
                        Button("Try again") { reload() }
                    } else if rows.isEmpty {
                        Text("Your local projects work even when your Mac is offline.").foregroundStyle(.secondary)
                    }
                    ForEach(rows) { row in
                        Button { selected = .phone(row.id) } label: {
                            Label {
                                Text(row.goal).font(.headline).lineLimit(3)
                                Text(row.tasks.first(where: { !$0.done })?.text ?? row.journal.last ?? (row.criterion.isEmpty ? "Goal saved · No steps yet" : row.criterion))
                                    .font(.subheadline).foregroundStyle(Color(uiColor: .label).opacity(0.7)).lineLimit(2)
                            } icon: { Image(systemName: "iphone") }
                        }
                    }
                }
            }
            .navigationTitle("Planetary")
            .onAppear { traceStep("list"); reload() }
            .sheet(isPresented: $creating) {
                NavigationStack {
                    Form {
                        Section("What would you like to accomplish?") {
                            TextField("Describe your goal", text: $goal, axis: .vertical).lineLimit(3...8)
                        }
                        Section {
                            Label("This iPhone", systemImage: "iphone")
                        } footer: {
                            Text("This project stays on your iPhone. Saving a goal here won’t start the Mac agent or send it to ChatGPT.")
                        }
                        if failed { Text("Couldn’t save. Check the available space and reopen your projects.") }
                    }
                    .navigationTitle("New project").navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) { Button("Cancel") { creating = false } }
                        ToolbarItem(placement: .confirmationAction) {
                            Button("Save goal") { create() }
                                .disabled(!valid(goal.trimmingCharacters(in: .whitespacesAndNewlines), limit: 600))
                        }
                    }
                }
            }
        }
    }
}

private struct LocalProject: View {
    let id: UUID
    @State private var item: PhoneProject?
    @State private var failed = false
    private let store = PhoneStore.device

    var body: some View {
        Group {
            if let row = item {
                ProjectPage(goal: row.goal, criterion: row.criterion, editable: !row.tasks.contains(where: \.done),
                            tasks: row.tasks, entries: row.journal) { action in
                    do { item = try store.edit(row, action); return true }
                    catch { failed = true; return false }
                } extras: {
                    Section {
                        Label("Saved on this iPhone", systemImage: "iphone")
                        Text("No agent is working on this goal. Updates are saved as notes.")
                            .font(.subheadline).foregroundStyle(.secondary)
                    }
                }
            } else {
                ContentUnavailableView("Project unavailable", systemImage: "lock")
            }
        }
        .onAppear { item = try? store.read().first { $0.id == id } }
        .navigationTitle("On this iPhone").navigationBarTitleDisplayMode(.inline)
        .alert("Update not saved", isPresented: $failed) {
            Button("Reload") { item = try? store.read().first { $0.id == id } }
        } message: { Text("Check for a newer version, duplicate step or full storage.") }
    }
}

// One editor. Its caller supplies only the actions of the selected home.
struct ProjectPage<Extras: View>: View {
    let goal: String
    let criterion: String
    let editable: Bool
    let tasks: [PersonalTask]
    let entries: [String]
    let save: (ProjectEdit) async -> Bool
    @ViewBuilder let extras: () -> Extras
    @State private var entry = ""
    @State private var step = ""
    @State private var outcome = ""
    @State private var editing = false
    @State private var sending = false

    private func submit(_ edit: ProjectEdit) {
        guard !sending else { return }
        sending = true
        Task {
            defer { sending = false }
            guard await save(edit) else { return }
            switch edit {
            case .record: entry = ""
            case .add: step = ""
            case .outcome: editing = false
            case .toggle: break
            }
        }
    }

    var body: some View {
        List {
            Section {
                Text(goal).font(.title2.bold())
                if criterion.isEmpty || editing {
                    HStack {
                        TextField("What would count as success?", text: $outcome, axis: .vertical)
                        Button("Save") { submit(.outcome(outcome)) }.disabled(!editable || !valid(outcome))
                    }
                } else {
                    Text(criterion).foregroundStyle(.secondary)
                    if editable { Button("Edit outcome") { outcome = criterion; editing = true } }
                }
            }
            extras()
            if !criterion.isEmpty {
                Section("Next steps") {
                    ForEach(tasks, id: \.text) { task in
                        Button { submit(.toggle(task)) } label: {
                            Label(task.text, systemImage: task.done ? "checkmark.circle.fill" : "circle")
                                .strikethrough(task.done)
                        }.accessibilityValue(task.done ? "Complete" : "Open")
                    }
                    if tasks.count < 12 {
                        HStack {
                            TextField("Add a step", text: $step, axis: .vertical)
                            Button("Add") { submit(.add(step)) }
                                .disabled(!valid(step) || tasks.contains { $0.text == step })
                        }
                    }
                }
            }
            Section("Project updates") {
                if entries.isEmpty { Text("Record a decision or a change.").foregroundStyle(.secondary) }
                ForEach(entries.indices, id: \.self) { Text(entries[$0]) }
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) {
            HStack {
                TextField(entries.count < 12 ? "Add a project note" : "Update limit reached", text: $entry, axis: .vertical)
                    .textFieldStyle(.roundedBorder).lineLimit(1...4).disabled(entries.count >= 12)
                Button("Save note") { submit(.record(entry)) }
                    .disabled(!valid(entry) || entries.count >= 12)
            }.padding().background(.bar)
        }
        .disabled(sending)
    }
}

#if PHONE_CONTROLLER && !AGENT_TEST
private struct MacEnrollment: View {
    @Environment(\.scenePhase) private var phase
    @State private var offer = ""
    @State private var code = ""
    @State private var connected = false
    @State private var problem = ""
    private let channel = PhoneChannel.shared

    private func end() {
        channel.close()
        offer = ""
        code = ""
        connected = false
    }

    var body: some View {
        Group {
            if connected {
                HostedProject()
            } else {
                List {
                    Section {
                        Label("Work on your Mac", systemImage: "macbook").font(.title2.bold())
                        Text("Use the same trusted Wi-Fi. Only the Mac project you approve will open. Your iPhone projects stay here.")
                        Text("Five-minute development trial · Fictional information only").font(.footnote)
                    }
                    if offer.isEmpty {
                        Button("Start pairing") {
                            do {
                                problem = ""
                                offer = try channel.offer()
                            } catch { problem = "Couldn't create protected keys. Unlock your phone and check that it has a passcode." }
                        }
                    } else {
                        Section("iPhone code") {
                            Text(offer).monospaced().bold()
                            Text("Check this code on your Mac before allowing the connection. Keep Planetary open.")
                        }
                        if !code.isEmpty {
                            Section("Mac code") {
                                Text(code).monospaced().bold()
                                Text("Only continue if this matches the Mac. Sending a message uses the Mac’s ChatGPT plan and recent conversation in this project.")
                                Button("Codes match · Open project") {
                                    channel.confirm()
                                    if channel.valid { connected = true }
                                    else { end(); problem = "Pairing expired." }
                                }
                            }
                        } else { ProgressView("Waiting for your Mac…") }
                        Button("Cancel pairing", role: .cancel) { end() }
                    }
                    if !problem.isEmpty { Text(problem).foregroundStyle(.secondary) }
                }
                .navigationTitle("Connect to Mac")
            }
        }
        .task(id: offer) {
            guard !offer.isEmpty else { return }
            for _ in 0..<600 {
                do { try await Task.sleep(for: .milliseconds(500)) } catch { return }
                if connected || offer.isEmpty { return }
                if code.isEmpty, let value = try? channel.review() { code = value }
            }
            if !connected { end(); problem = "Pairing expired." }
        }
        .onChange(of: phase) { _, value in if value == .background { end() } }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.protectedDataWillBecomeUnavailableNotification)) { _ in end() }
        .onDisappear { end() }
    }
}
#endif
