import Foundation

@main
struct ExerciseStore {
    static func checkAgent() throws {
        let scope = UUID()
        func payload(_ phase: String, extra: Bool = false) throws -> Data {
            let agent = MacAgentView(phase: phase, message: "", answer: "")
            let row = ProjectView(scope: scope, goal: "Review public code", criterion: "", tasks: [],
                                  editable: false, revision: UUID().uuidString, expires: milliseconds() + 30_000,
                                  journal: extra ? ["not part of this grant"] : nil, agent: agent)
            return try JSONEncoder().encode(row)
        }
        func reject(_ action: () throws -> Void) {
            do { try action(); fatalError("unexpected grant") } catch { }
        }
        var plain = Companion()
        let (ticket, _) = try plain.begin(.refresh)
        reject { try plain.receive(payload("ready"), ticket: ticket) }
        var client = Companion(workspace: true)
        func refresh(_ phase: String, extra: Bool = false) throws {
            let (id, _) = try client.begin(.refresh)
            try client.receive(payload(phase, extra: extra), ticket: id)
        }
        reject { try refresh("ready", extra: true) }
        reject { try refresh("unknown") }
        try refresh("complete")
        guard let visible = client.completedReply else { fatalError("missing completed reply") }
        precondition(!visible.expired())
        precondition(visible.expired(at: milliseconds() + 31_000))
        precondition(visible.expired(tick: .now.advanced(by: .seconds(31))))
        client.lock()
        precondition(client.completedReply == nil)
        try refresh("ready")
        reject { _ = try client.begin(.develop("Find a label")) }
        try refresh("ready")
        let (id, packet) = try client.begin(.ask("Check this"))
        precondition(packet.kind == "ask" && packet.text == "Check this" && packet.approved == true)
        try client.receive(payload("working"), ticket: id)
        reject { _ = try client.begin(.ask("Another one")) }
        try refresh("working")
        precondition(client.completedReply == nil)
        let (stop, request) = try client.begin(.stopAgent)
        precondition(request.kind == "stopAgent")
        client.lock()
        reject { try client.receive(payload("complete"), ticket: stop) }
        precondition(client.project == nil)
    }

    @MainActor static func main() throws {
        try checkAgent()
        let directory = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        let store = PhoneStore(directory: directory)
        func rejected(_ run: () throws -> PhoneProject) {
            do { _ = try run(); fatalError("unexpected write") } catch { }
        }
        let first = try store.create("Review public code")
        let second = try store.create(first.goal)
        precondition(first.id != second.id)
        let updated = try store.edit(first, .record("Only project one"))
        rejected { try store.edit(first, .record("Stale edit")) }
        rejected { try store.edit(second, .add("No outcome")) }
        rejected { try store.edit(second, .record("Invalid\nupdate")) }
        let confirmed = try store.edit(second, .outcome("Find a useful example"))
        let step = try store.edit(confirmed, .add("Review the test"))
        rejected { try store.edit(step, .add("Review the test")) }
        let checked = try store.edit(step, .toggle(step.tasks[0]))
        rejected { try store.edit(checked, .outcome("Changed under completed work")) }
        let undone = try store.edit(checked, .toggle(checked.tasks[0]))
        let rows = try PhoneStore(directory: directory).read()
        precondition(rows == [undone,updated] && !undone.tasks[0].done && undone.journal.isEmpty)
        let file = directory.appending(path: "projects-v1.json")
        for damage in ["{", "{\"format\":2,\"projects\":[]}"] {
            try Data(damage.utf8).write(to: file)
            rejected { try store.create("Do not overwrite") }
            let saved = try Data(contentsOf: file)
            precondition(saved == Data(damage.utf8))
        }
        print("Phone store passed isolation, stale revisions, correction, reopen and damage checks.")
    }
}
