import SwiftUI

@main
struct Planetary: App {
    var body: some Scene {
        WindowGroup {
            #if targetEnvironment(simulator)
            if CommandLine.arguments.contains("--development") {
                DevelopmentView()
            } else if CommandLine.arguments.contains("--workshop") {
                WorkshopPreview()
            } else {
                Projects()
            }
            #elseif PHONE_LOCAL_ONLY
            Projects()
            #else
            ContentUnavailableView("Device access is off", systemImage: "lock.shield",
                description: Text("Physical pairing requires a separate security review and owner authorization."))
            #endif
        }
    }
}

#if targetEnvironment(simulator)
// Disposable demonstration only. The interop test exercises the same Swift
// client against the Node owner service separately from this UI fixture.
private struct WorkshopFixture {
    private var state = ProjectView(scope: UUID(), goal: "Organize an accessible repair workshop",
        criterion: "", tasks: [.init(text: "Verify step-free access with the host", done: false)],
        editable: true, revision: "", expires: 0)

    mutating func answer(_ packet: ReviewPacket) throws -> Data {
        if packet.kind != "refresh" {
            guard packet.approved == true, packet.revision == state.revision,
                  state.expires > milliseconds() else { throw ReviewFailure.unavailable }
            switch packet.kind {
            case "confirm": state.criterion = packet.criterion ?? ""
            case "addTask": state.tasks.append(.init(text: packet.text ?? "", done: false))
            case "task":
                guard let index = state.tasks.firstIndex(where: { $0.text == packet.text }),
                      let done = packet.done else { throw ReviewFailure.unavailable }
                state.tasks[index].done = done
            default: throw ReviewFailure.unavailable
            }
        }
        state.revision = UUID().uuidString.lowercased()
        state.expires = milliseconds() + 60_000
        state.editable = !state.tasks.contains { $0.done }
        return try JSONEncoder().encode(state)
    }
}

private struct WorkshopPreview: View {
    @Environment(\.scenePhase) private var phase
    @State private var companion = Companion()
    @State private var fixture = WorkshopFixture()
    @State private var criterion = ""
    @State private var task = ""
    @State private var message = "Practice with an invented project. Nothing leaves this simulator."

    private func hide() {
        companion.lock()
        criterion = ""
        task = ""
        message = "Open the project again to review the latest version."
    }

    private func act(_ choice: OwnerChoice) {
        guard phase == .active else { hide(); return }
        do {
            let (ticket, packet) = try companion.begin(choice)
            try companion.receive(fixture.answer(packet), ticket: ticket)
            criterion = companion.project?.criterion ?? ""
            task = ""
            message = "Practice only. No one has been contacted."
        } catch {
            hide()
            message = "Review the latest project before trying again."
        }
    }

    var body: some View {
        NavigationStack {
            List {
                Section("Fictional project · Offline") {
                    Text(message)
                    if phase == .active, let view = companion.project {
                        Text(view.goal).font(.title2.bold())
                    } else {
                        Button("Open project") { act(.refresh) }
                    }
                }
                if phase == .active, let view = companion.project {
                    Section("What would count as success?") {
                        TextField("For example, a room with a ramp", text: $criterion, axis: .vertical)
                            .disabled(!view.editable).autocorrectionDisabled()
                        if view.editable {
                            Button("Confirm criterion") { act(.confirm(criterion)) }
                                .disabled(criterion.isEmpty || criterion.utf16.count > 200)
                        }
                    }
                    if criterion != view.criterion {
                        Text("Confirm your changes before working on tasks.")
                    } else if !view.criterion.isEmpty {
                        Section("My tasks") {
                            ForEach(view.tasks, id: \.text) { item in
                                Button { act(.toggle(item)) } label: {
                                    Label(item.text, systemImage: item.done ? "checkmark.circle.fill" : "circle")
                                }.accessibilityHint(item.done ? "Undo completion" : "Mark complete")
                            }
                            if view.tasks.count < 12 {
                                TextField("New task", text: $task).autocorrectionDisabled()
                                Button("Add task") { act(.add(task)) }
                                    .disabled(task.isEmpty || task.utf16.count > 200)
                            }
                        }
                    }
                    Button("Hide project") { hide() }
                }
            }
            .navigationTitle("Planetary")
            .privacySensitive()
        }
        .onChange(of: phase) { _, value in if value != .active { hide() } }
        .task(id: companion.project?.revision) {
            guard companion.project != nil else { return }
            while !Task.isCancelled {
                do { try await Task.sleep(for: .milliseconds(250)) } catch { return }
                companion.expire()
                if companion.project == nil { hide(); return }
            }
        }
    }
}
#endif
