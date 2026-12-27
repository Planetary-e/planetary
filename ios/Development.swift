#if targetEnvironment(simulator)
import SwiftUI

// Only the disposable simulator's own container. The host test driver
// forwards packets to the paired client worker. No keys enter this app.
private struct Transmission: Encodable {
    let id: UUID
    let packet: ReviewPacket
}

struct DevelopmentView: View {
    @Environment(\.scenePhase) private var phase
    @State private var client = Companion(development: true)
    @State private var draft = ""
    @State private var busy = false
    @State private var started = false
    @State private var failed = false
    @FocusState private var typing: Bool
    private let green = Color(red: 0.08, green: 0.39, blue: 0.27)
    private let folder = URL(filePath: NSHomeDirectory()).appending(path: "tmp")

    private func send(_ action: OwnerChoice) async {
        guard !busy, phase == .active else { return }
        busy = true
        failed = false
        typing = false
        defer { busy = false }
        do {
            let (id, packet) = try client.begin(action)
            let input = folder.appending(path: "request.json")
            let reply = folder.appending(path: id.uuidString + ".json")
            try JSONEncoder().encode(Transmission(id: id, packet: packet)).write(to: input, options: .atomic)
            for _ in 0..<160 {
                try await Task.sleep(for: .milliseconds(75))
                guard phase == .active else { throw ReviewFailure.unavailable }
                if FileManager.default.fileExists(atPath: reply.path) {
                    let data = try Data(contentsOf: reply)
                    try? FileManager.default.removeItem(at: reply)
                    try client.receive(data, ticket: id)
                    if case .develop = action { draft = "" }
                    return
                }
            }
            throw ReviewFailure.unavailable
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
                client.expire()
            }
        }
    }
}
#endif
