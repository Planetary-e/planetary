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

// The mark and composer are shared by both homes. Only a verified
// Mac session gets a send action. A local note always has a save action.
struct PlanetMark: View {
    var size: CGFloat = 34
    var body: some View {
        ZStack {
            Circle().stroke(lineWidth: size * 0.065).padding(size * 0.16)
            Ellipse().stroke(lineWidth: size * 0.055)
                .frame(width: size, height: size * 0.34).rotationEffect(.degrees(-36))
            Circle().frame(width: size * 0.16).offset(x: size * 0.31, y: -size * 0.3)
        }.frame(width: size, height: size).accessibilityHidden(true)
    }
}

struct ProjectComposer: View {
    @Binding var text: String
    let placeholder: String
    let action: String
    let symbol: String
    let enabled: Bool
    var readOnly = false
    var stopping = false
    var limit = 200
    let submit: () -> Void
    var body: some View {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if !readOnly && !trimmed.isEmpty {
            if trimmed.utf16.count > limit || trimmed.utf8.count > 1500 {
                Text("Shorten this message (up to \(limit) characters).").font(.footnote).foregroundStyle(.secondary)
            } else if !valid(trimmed, limit: limit) {
                Text("Use a single line of plain text.").font(.footnote).foregroundStyle(.secondary)
            }
        }
        HStack(alignment: .bottom, spacing: 6) {
            TextField(placeholder, text: $text, axis: .vertical)
                .lineLimit(1...5).disabled(readOnly).autocorrectionDisabled()
                .accessibilityLabel(placeholder).padding(.leading, 14).padding(.vertical, 11)
            Button(action: submit) {
                Image(systemName: stopping ? "stop.fill" : symbol)
                    .font(.system(size: 17, weight: .bold)).foregroundStyle(.white)
                    .frame(width: 36, height: 36).background(stopping ? Color.red : Color.planet, in: Circle())
                    .opacity(enabled ? 1 : 0.44).frame(width: 44, height: 44)
            }.disabled(!enabled).accessibilityLabel(action)
        }
        .padding(4).background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 26))
        .padding(.horizontal, 16).padding(.vertical, 8).background(.background)
    }
}

extension Color {
    static let planet = Color(red: 0.03, green: 0.46, blue: 0.34)
}

struct OwnerMessage: View {
    let text: String
    var body: some View {
        Text(text).padding(.horizontal, 16).padding(.vertical, 11)
            .background(Color.planet.opacity(0.13), in: RoundedRectangle(cornerRadius: 21))
            .padding(.leading, 36).frame(maxWidth: .infinity, alignment: .trailing)
    }
}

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
    @State private var query = ""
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
        // Keep selection explicit. A bound navigation path reset during the opening Mac read.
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
        .tint(Color.planet)
        .privacySensitive()
        .overlay { if phase != .active { Color(uiColor: .systemBackground).ignoresSafeArea() } }
        .onChange(of: phase) { _, value in
            traceStep("phase \(value)")
            if value == .active { reload() }
            else if value == .background { rows = []; query = ""; creating = false; goal = ""; selected = nil }
        }
        #if targetEnvironment(simulator) && (!PHONE_CONTROLLER || AGENT_TEST)
        .task(id: phase) { [phase] in
            guard phase == .active else { macReady = false; return }
            let marker = URL(filePath: NSHomeDirectory()).appending(path: "tmp/visible-scope")
            while !Task.isCancelled {
                macReady = FileManager.default.fileExists(atPath: marker.path)
                try? await Task.sleep(for: .milliseconds(500))
            }
        }
        #endif
        #if PROJECT_EXERCISE && targetEnvironment(simulator)
        .task(id: phase) { [phase] in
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
                // On relaunch the test signal already exists. Allow the initial
                // list to mount before driving a selection, as on first launch.
                if CommandLine.arguments.contains("--return-phone") {
                    try await Task.sleep(for: .milliseconds(500))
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

    #if targetEnvironment(simulator) || PHONE_CONTROLLER
    private func macCard(ready: Bool, title: String, subtitle: String) -> some View {
        Button { selected = .mac } label: {
            HStack(spacing: 16) {
                VStack(alignment: .leading, spacing: 8) {
                    Label("Mac", systemImage: "macbook").font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color(red: 0.75, green: 0.98, blue: 0.85))
                    Text(title).font(.title3.bold())
                    Text(subtitle).font(.subheadline).foregroundStyle(.white.opacity(0.9))
                }.fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
                Image(systemName: "arrow.up.right").font(.headline)
                    .frame(width: 36, height: 36).background(.white.opacity(0.17), in: Circle())
            }
            .foregroundStyle(.white).padding(20)
            .background(alignment: .trailing) {
                PlanetMark(size: 162).foregroundStyle(.white.opacity(0.07)).offset(x: 34, y: -14)
            }
            .background(LinearGradient(colors: [Color(red: 0.03, green: 0.24, blue: 0.21), .planet],
                startPoint: .leading, endPoint: .bottomTrailing))
            .clipShape(RoundedRectangle(cornerRadius: 24))
        }.buttonStyle(.plain).disabled(!ready)
    }
    #endif

    private var projectList: some View {
        let term = query.trimmingCharacters(in: .whitespacesAndNewlines)
        let matches = rows.filter { row in
            term.isEmpty || ([row.goal, row.criterion] + row.journal + row.tasks.map(\.text)).contains {
                $0.localizedCaseInsensitiveContains(term)
            }
        }
        return ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 9) {
                    PlanetMark().foregroundStyle(Color.planet)
                    Text("Planetary").font(.title.bold()).tracking(-1)
                    Spacer()
                    Button { creating = true } label: {
                        Image(systemName: "square.and.pencil").font(.title3.weight(.medium))
                            .frame(width: 44, height: 44).background(Color(.secondarySystemBackground), in: Circle())
                    }.accessibilityLabel("New project on iPhone").disabled(failed || rows.count >= 64)
                }.padding(.bottom, 18)
                if !rows.isEmpty {
                    HStack {
                        Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                        TextField("Search iPhone projects", text: $query).autocorrectionDisabled()
                        if !query.isEmpty {
                            Button { query = "" } label: { Image(systemName: "xmark.circle.fill") }
                                .accessibilityLabel("Clear search")
                        }
                    }.padding(.horizontal, 14).frame(minHeight: 44)
                        .background(Color(.secondarySystemBackground), in: Capsule()).padding(.bottom, 20)
                }
                #if PHONE_CONTROLLER && !AGENT_TEST
                macCard(ready: true, title: "Connect to a Mac project", subtitle: "Chat with your agent. Work stays on your Mac.")
                #elseif targetEnvironment(simulator)
                if CommandLine.arguments.contains("--workspace") {
                    macCard(ready: macReady, title: "Open Mac project",
                            subtitle: macReady ? "Ready on your Mac" : "Choose a project and allow control on your Mac")
                }
                #endif
                Text("On this iPhone").font(.title3.bold()).padding(.top, 28).padding(.bottom, 6)
                if failed {
                    Text("Couldn’t open local projects. Existing files are unchanged.")
                    Button("Try again") { reload() }
                } else if rows.isEmpty {
                    Text("Keep notes and next steps here, even offline. The Mac agent can’t see these projects.")
                        .foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                    Button { creating = true } label: {
                        Label("New project on iPhone", systemImage: "plus").font(.headline)
                            .frame(maxWidth: .infinity, minHeight: 48)
                            .background(Color.planet.opacity(0.1), in: RoundedRectangle(cornerRadius: 16))
                    }.padding(.top, 16)
                } else if matches.isEmpty {
                    Text("No matching projects").foregroundStyle(.secondary).padding(.vertical, 16)
                }
                ForEach(matches) { row in
                    Button { selected = .phone(row.id) } label: {
                        HStack(spacing: 14) {
                            Image(systemName: row.tasks.isEmpty ? "note.text" : "checklist")
                                .font(.title3).foregroundStyle(Color.planet)
                                .frame(width: 46, height: 46).background(Color.planet.opacity(0.10), in: Circle())
                            VStack(alignment: .leading, spacing: 4) {
                                Text(row.goal).font(.body.weight(.semibold)).lineLimit(2)
                                Text(row.tasks.first(where: { !$0.done })?.text ?? row.journal.last ??
                                    (row.criterion.isEmpty ? "Add a note or next step" : row.criterion))
                                    .font(.subheadline).foregroundStyle(.secondary).lineLimit(2)
                            }
                            Spacer(minLength: 0)
                            Image(systemName: "chevron.right").font(.caption.bold()).foregroundStyle(.tertiary)
                        }.padding(.vertical, 16).contentShape(Rectangle())
                    }.buttonStyle(.plain)
                    Divider().padding(.leading, 60)
                }
                Label("Public or fictional work only. Local notes have no backup.", systemImage: "lock")
                    .font(.footnote).foregroundStyle(.secondary).padding(.vertical, 20)
            }.padding(.horizontal, 20).padding(.top, 12)
        }
        .scrollDismissesKeyboard(.interactively)
        .onAppear { traceStep("list"); reload() }
        .sheet(isPresented: $creating) {
            NavigationStack {
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        Label("On this iPhone", systemImage: "iphone").foregroundStyle(Color.planet)
                        TextField("What are you working on?", text: $goal, axis: .vertical)
                            .font(.title2.weight(.medium)).lineLimit(2...8)
                        Divider()
                        Text("Notes and steps only. This project has no backup. To use ChatGPT, connect to your Mac instead.")
                            .foregroundStyle(.secondary)
                        if failed { Text("Couldn’t save. Check the available space and reopen your projects.") }
                    }.padding(20)
                }
                .navigationTitle("New project").navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancel") { creating = false } }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Create") { create() }
                            .disabled(!valid(goal.trimmingCharacters(in: .whitespacesAndNewlines), limit: 600))
                    }
                }
            }.presentationDetents([.medium, .large])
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
                    Label("Local notes only · No AI or backup", systemImage: "iphone")
                        .font(.footnote).foregroundStyle(.secondary)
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
        ScrollViewReader { reader in
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(goal).font(.title2.bold()).tracking(-0.4)
                    extras()
                    if editing {
                        TextField("Describe the outcome", text: $outcome, axis: .vertical)
                            .padding(12).background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 16))
                        HStack {
                            Button("Cancel") { editing = false }
                            Spacer()
                            Button("Save outcome") { submit(.outcome(outcome)) }
                                .disabled(!editable || !valid(outcome))
                        }
                    } else {
                        if !criterion.isEmpty { Text(criterion).foregroundStyle(.secondary) }
                        if editable {
                            Button(criterion.isEmpty ? "Add an outcome" : "Edit outcome", systemImage: "scope") {
                                outcome = criterion
                                editing = true
                            }.font(.subheadline.weight(.medium))
                        }
                    }
                    if !criterion.isEmpty {
                        Divider()
                        Text("Next steps").font(.headline)
                        ForEach(tasks, id: \.text) { task in
                            Button { submit(.toggle(task)) } label: {
                                Label(task.text, systemImage: task.done ? "checkmark.circle.fill" : "circle")
                                    .strikethrough(task.done).multilineTextAlignment(.leading)
                                    .frame(maxWidth: .infinity, minHeight: 40, alignment: .leading)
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
                    Divider()
                    Text("Notes").font(.headline)
                    if entries.isEmpty { Text("Save a decision or an update below.").foregroundStyle(.secondary) }
                    ForEach(entries.indices, id: \.self) { i in OwnerMessage(text: entries[i]).id(i) }
                }.frame(maxWidth: .infinity, alignment: .leading).padding(20)
            }
            .onChange(of: entries.count) { _, count in
                if count > 0 { withAnimation { reader.scrollTo(count - 1, anchor: .bottom) } }
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) {
            let note = entry.trimmingCharacters(in: .whitespacesAndNewlines)
            ProjectComposer(text: $entry, placeholder: entries.count < 12 ? "Write a note" : "Note limit reached",
                action: "Save note", symbol: "checkmark", enabled: valid(note) && entries.count < 12,
                readOnly: entries.count >= 12) { submit(.record(note)) }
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
                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        PlanetMark(size: 54).foregroundStyle(Color.planet)
                        Text(offer.isEmpty ? "Chat through your Mac" : code.isEmpty ? "Check your Mac" : "Compare the codes")
                            .font(.largeTitle.bold()).tracking(-0.9)
                        if offer.isEmpty {
                            Text("Your Mac runs the agent and keeps the conversation. Your iPhone notes stay here.")
                            Label("Keep both devices on the same trusted Wi-Fi.", systemImage: "wifi")
                            Label("Use fictional messages only for this five-minute trial.", systemImage: "clock")
                            Button("Start pairing") {
                                do {
                                    problem = ""
                                    offer = try channel.offer()
                                } catch { problem = "Couldn't create protected keys. Unlock your phone and check that it has a passcode." }
                            }.buttonStyle(.borderedProminent).controlSize(.large)
                        } else {
                            Text("On your Mac, open Connect iPhone.command and select your project. Check the iPhone code before allowing access.")
                            VStack(alignment: .leading, spacing: 8) {
                                Text("iPhone code").font(.subheadline).foregroundStyle(.secondary)
                                Text(offer).font(.title3.monospaced().bold()).minimumScaleFactor(0.7).lineLimit(1)
                                if !code.isEmpty {
                                    Divider()
                                    Text("Mac code").font(.subheadline).foregroundStyle(.secondary)
                                    Text(code).font(.title3.monospaced().bold()).minimumScaleFactor(0.7).lineLimit(1)
                                }
                            }.frame(maxWidth: .infinity, alignment: .leading).padding(18)
                                .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 20))
                            if !code.isEmpty {
                                Text("Check both codes before continuing. ChatGPT receives messages and eligible recent conversation.")
                                Button("Codes match · Open project") {
                                    channel.confirm()
                                    if channel.valid { connected = true }
                                    else { end(); problem = "Pairing expired." }
                                }.buttonStyle(.borderedProminent).controlSize(.large)
                            } else {
                                HStack { ProgressView(); Text("Waiting for your Mac…") }
                                Text("Keep Planetary open on this screen.").foregroundStyle(.secondary)
                            }
                            Button("Cancel pairing", role: .cancel) { end() }
                        }
                        if !problem.isEmpty { Text(problem).foregroundStyle(.secondary) }
                    }.frame(maxWidth: .infinity, alignment: .leading).padding(24)
                }
                .navigationTitle("Connect to Mac").navigationBarTitleDisplayMode(.inline)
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
