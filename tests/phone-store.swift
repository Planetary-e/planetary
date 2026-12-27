import Foundation

@main
struct ExerciseStore {
    @MainActor static func main() throws {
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
