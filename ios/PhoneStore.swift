import Foundation

// Only locally created projects are encodable here. No imported session,
// project projection, job, provider setting or permission belongs in this file.
struct PhoneProject: Codable, Identifiable, Equatable {
    let id: UUID
    let goal: String
    var revision = UUID()
    var criterion = ""
    var tasks: [PersonalTask] = []
    var journal: [String] = []

    var intact: Bool {
        valid(goal, limit: 600) && (criterion.isEmpty || valid(criterion)) &&
        tasks.count <= 12 && (tasks.isEmpty || !criterion.isEmpty) &&
        Set(tasks.map(\.text)).count == tasks.count && tasks.allSatisfy { valid($0.text) } &&
        journal.count <= 12 && journal.allSatisfy { valid($0) }
    }
}

struct PhoneStore {
    private struct Archive: Codable {
        var format = 1
        var projects: [PhoneProject] = []
    }
    private let file: URL
    init(directory: URL) {
        file = directory.appending(path: "projects-v1.json")
    }
    static var device: PhoneStore {
        PhoneStore(directory: URL.applicationSupportDirectory.appending(path: "Planetary", directoryHint: .isDirectory))
    }

    func read() throws -> [PhoneProject] {
        let data: Data
        do { data = try Data(contentsOf: file) }
        catch CocoaError.fileReadNoSuchFile { return [] }
        guard data.count <= 2_000_000 else { throw ReviewFailure.unavailable }
        let archive = try JSONDecoder().decode(Archive.self, from: data)
        let rows = archive.projects
        guard archive.format == 1, rows.count <= 64, Set(rows.map(\.id)).count == rows.count,
              rows.allSatisfy(\.intact) else { throw ReviewFailure.unavailable }
        return rows
    }

    private func save(_ rows: [PhoneProject]) throws {
        guard rows.count <= 64, rows.allSatisfy(\.intact) else { throw ReviewFailure.unavailable }
        var folder = file.deletingLastPathComponent()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let data = try JSONEncoder().encode(Archive(projects: rows))
        guard data.count <= 2_000_000 else { throw ReviewFailure.unavailable }
        #if os(iOS)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try folder.setResourceValues(values)
        try data.write(to: file, options: [.atomic, .completeFileProtection])
        #else
        try data.write(to: file, options: .atomic)
        #endif
    }

    @MainActor func create(_ goal: String) throws -> PhoneProject {
        let row = PhoneProject(id: UUID(), goal: goal)
        try save([row] + read())
        return row
    }

    @MainActor func edit(_ previous: PhoneProject, _ action: ProjectEdit) throws -> PhoneProject {
        var projects = try read()
        guard let index = projects.firstIndex(of: previous) else { throw ReviewFailure.unavailable }
        var row = projects.remove(at: index)
        switch action {
        case .outcome(let text):
            guard valid(text), !row.tasks.contains(where: \.done) else { throw ReviewFailure.unavailable }
            row.criterion = text
        case .add(let text): row.tasks.append(PersonalTask(text: text, done: false))
        case .record(let text): row.journal.append(text)
        case .toggle(let task):
            guard let idx = row.tasks.firstIndex(of: task) else { throw ReviewFailure.unavailable }
            row.tasks[idx].done.toggle()
        }
        row.revision = UUID()
        try save([row] + projects)
        return row
    }
}
