import Foundation
import CryptoKit

struct PersonalTask: Codable, Equatable {
    let text: String
    var done: Bool
}

enum ProjectEdit {
    case outcome(String), add(String), toggle(PersonalTask), record(String)
}

#if targetEnvironment(simulator) || os(macOS) || PHONE_CONTROLLER
struct MacCheck: Codable {
    let phase: String
    let message: String
}

struct SourceReview: Codable {
    let request: String
    let status: String
    let message: String
    let diff: String
}

struct MacAgentView: Codable {
    let phase: String
    let message: String
    let answer: String
}

// A display-only copy cannot supply an action revision, refresh itself or
// outlive the original authorized view, even if the device clock changes.
struct VisibleReply: Identifiable {
    let id = UUID()
    let agent: MacAgentView
    fileprivate let expires: Int64
    fileprivate let deadline: ContinuousClock.Instant

    func expired(at wall: Int64 = milliseconds(), tick: ContinuousClock.Instant = .now) -> Bool {
        wall >= expires || tick >= deadline
    }
}

struct ProjectView: Codable {
    let scope: UUID
    let goal: String
    var criterion: String
    var tasks: [PersonalTask]
    var editable: Bool
    var revision: String
    var expires: Int64
    var development: SourceReview? = nil
    var journal: [String]? = nil
    var check: MacCheck? = nil
    var agent: MacAgentView? = nil
}

enum OwnerChoice {
    case ask(String), stopAgent
    case refresh
    case confirm(String)
    case add(String)
    case toggle(PersonalTask)
    case develop(String)
    case apply, undo, discard
    case record(String), checkSource, stopCheck
}

struct ReviewPacket: Encodable {
    let kind: String
    var approved: Bool?
    var revision: String?
    var criterion: String?
    var text: String?
    var done: Bool?
}
#endif

enum ReviewFailure: Error {
    case unavailable
}

func milliseconds() -> Int64 { Int64(Date().timeIntervalSince1970 * 1000) }

func valid(_ text: String, limit: Int = 200) -> Bool {
    !text.isEmpty && text.utf16.count <= limit && !text.contains("<|") &&
    text == text.trimmingCharacters(in: .whitespacesAndNewlines) &&
    text.unicodeScalars.allSatisfy {
        switch $0.properties.generalCategory {
        case .control, .format, .unassigned, .surrogate, .privateUse, .lineSeparator, .paragraphSeparator: false
        default: true
        }
    }
}

#if targetEnvironment(simulator) || os(macOS) || PHONE_CONTROLLER
struct Companion {
    private let development: Bool
    private let workspace: Bool
    init(development: Bool = false, workspace: Bool = false) {
        self.development = development || workspace
        self.workspace = workspace
    }
    private(set) var project: ProjectView?
    private var pending: UUID?
    // Keep only an in-memory comparison digest and bounded one-use IDs
    // through invalidation. A new approved project needs a fresh client.
    private var scope: UUID?
    private var agentMode: Bool?
    private var goalDigest: SHA256.Digest?
    private var consumed = Set<UUID>()
    private var deadline: ContinuousClock.Instant?
    private var lastWall: Int64 = 0

    var completedReply: VisibleReply? {
        guard let project, let agent = project.agent, agent.phase == "complete", let deadline else { return nil }
        return VisibleReply(agent: agent, expires: project.expires, deadline: deadline)
    }

    mutating func lock() {
        project = nil
        pending = nil
        deadline = nil
    }

    mutating func expire(at wall: Int64 = milliseconds(), tick: ContinuousClock.Instant = .now) {
        if let project, let deadline, wall < lastWall || wall >= project.expires || tick >= deadline {
            lock()
        }
        lastWall = max(lastWall, wall)
    }

    // Consume a view once. Losing an acknowledgement requires a fresh read.
    mutating func begin(_ choice: OwnerChoice, at wall: Int64 = milliseconds(),
                        tick: ContinuousClock.Instant = .now) throws -> (UUID, ReviewPacket) {
        expire(at: wall, tick: tick)
        let previous = project
        lock()
        guard wall >= lastWall else { throw ReviewFailure.unavailable }
        var packet: ReviewPacket
        if previous?.agent != nil {
            switch choice {
            case .refresh, .ask, .stopAgent: break
            default: throw ReviewFailure.unavailable
            }
        }
        switch choice {
        case .ask(let text):
            guard workspace, let previous, let agent = previous.agent, agent.phase != "working",
                  valid(text, limit: 600), text.utf8.count <= 1500 else { throw ReviewFailure.unavailable }
            packet = ReviewPacket(kind: "ask", approved: true, revision: previous.revision, text: text)
        case .stopAgent:
            guard workspace, let previous, previous.agent?.phase == "working" else { throw ReviewFailure.unavailable }
            packet = ReviewPacket(kind: "stopAgent", approved: true, revision: previous.revision)
        case .refresh:
            packet = ReviewPacket(kind: "refresh")
        case .record(let text):
            guard workspace, let previous, let journal = previous.journal, journal.count < 12,
                  valid(text) else { throw ReviewFailure.unavailable }
            packet = ReviewPacket(kind: "record", approved: true, revision: previous.revision, text: text)
        case .checkSource, .stopCheck:
            guard workspace, let previous, let check = previous.check else { throw ReviewFailure.unavailable }
            let running = check.phase == "running"
            if case .stopCheck = choice {
                guard running else { throw ReviewFailure.unavailable }
            } else if running { throw ReviewFailure.unavailable }
            packet = ReviewPacket(kind: running ? "stopCheck" : "checkSource", approved: true, revision: previous.revision)
        case .develop(let request):
            guard development, let previous, valid(request) else { throw ReviewFailure.unavailable }
            packet = ReviewPacket(kind: "develop", approved: true, revision: previous.revision, text: request)
        case .apply, .undo, .discard:
            guard development, let previous, let status = previous.development?.status else {
                throw ReviewFailure.unavailable
            }
            let action: String
            switch choice {
            case .apply where status == "review": action = "apply"
            case .undo where status == "applied": action = "undo"
            case .discard where status == "review" || status == "clarify" || status == "found": action = "discard"
            default: throw ReviewFailure.unavailable
            }
            packet = ReviewPacket(kind: action, approved: true, revision: previous.revision)
        case .confirm(let criterion):
            guard previous?.editable == true, valid(criterion) else { throw ReviewFailure.unavailable }
            packet = ReviewPacket(kind: "confirm", approved: true, revision: previous?.revision, criterion: criterion)
        case .add(let text):
            guard let previous, !previous.criterion.isEmpty, valid(text), previous.tasks.count < 12,
                  !previous.tasks.contains(where: { $0.text == text }) else { throw ReviewFailure.unavailable }
            packet = ReviewPacket(kind: "addTask", approved: true, revision: previous.revision, text: text)
        case .toggle(let task):
            guard let previous, !previous.criterion.isEmpty, previous.tasks.contains(task) else {
                throw ReviewFailure.unavailable
            }
            packet = ReviewPacket(kind: "task", approved: true, revision: previous.revision,
                                  text: task.text, done: !task.done)
        }
        let ticket = UUID()
        pending = ticket
        deadline = tick.advanced(by: .seconds(60))
        return (ticket, packet)
    }

    mutating func receive(_ data: Data, ticket: UUID, at wall: Int64 = milliseconds(),
                          tick: ContinuousClock.Instant = .now) throws {
        guard pending == ticket else { throw ReviewFailure.unavailable }
        let limit = deadline
        lock()
        var allowed: Set<String> = ["scope", "goal", "criterion", "tasks", "editable", "revision", "expires"]
        guard wall >= lastWall, let limit, tick < limit, data.count <= 16384,
              let fields = try JSONSerialization.jsonObject(with: data) as? [String: Any] else { throw ReviewFailure.unavailable }
        let isAgent = workspace && fields["agent"] != nil
        if isAgent { allowed.insert("agent") }
        else {
            if development { allowed.insert("development") }
            if workspace { allowed.formUnion(["journal","check"]) }
        }
        guard agentMode == nil || agentMode == isAgent, Set(fields.keys) == allowed,
              let tasks = fields["tasks"] as? [[String: Any]], tasks.count <= 12,
              tasks.allSatisfy({ Set($0.keys) == ["text", "done"] }) else { throw ReviewFailure.unavailable }
        let next = try JSONDecoder().decode(ProjectView.self, from: data)
        if isAgent {
            guard let agent = next.agent, let raw = fields["agent"] as? [String: Any],
                  Set(raw.keys) == ["phase", "message", "answer"],
                  ["ready","working","complete","paused","stopped","failed"].contains(agent.phase),
                  agent.message.isEmpty || valid(agent.message, limit: 600),
                  agent.answer.utf8.count <= 8000, next.criterion.isEmpty, next.tasks.isEmpty,
                  !next.editable else { throw ReviewFailure.unavailable }
        } else if workspace {
            guard let journal = next.journal, journal.count <= 12, journal.allSatisfy({ valid($0) }),
                  let check = next.check, let raw = fields["check"] as? [String: Any],
                  Set(raw.keys) == ["phase", "message"], valid(check.message),
                  ["idle","running","cancelled","failed","complete"].contains(check.phase) else {
                throw ReviewFailure.unavailable
            }
        }
        if development && !isAgent {
            guard let source = next.development, let raw = fields["development"] as? [String: Any],
                  Set(raw.keys) == ["status", "message", "diff", "request"],
                  ["ready","review","clarify","stopped","applied","undone","found"].contains(source.status),
                  source.request.isEmpty || valid(source.request),
                  valid(source.message), source.diff.utf8.count <= 6000,
                  ["review","applied","undone"].contains(source.status) == !source.diff.isEmpty else {
                throw ReviewFailure.unavailable
            }
        }
        let digest = SHA256.hash(data: Data(next.goal.utf8))
        guard scope == nil || scope == next.scope,
              goalDigest == nil || goalDigest == digest, valid(next.goal, limit: 600), next.criterion.isEmpty || valid(next.criterion),
              next.tasks.allSatisfy({ valid($0.text) }),
              Set(next.tasks.map { $0.text }).count == next.tasks.count,
              consumed.count < 128, let revision = UUID(uuidString: next.revision), !consumed.contains(revision),
              next.expires > wall, next.expires - wall <= 60_000 else { throw ReviewFailure.unavailable }
        project = next
        lastWall = wall
        consumed.insert(revision)
        scope = next.scope
        agentMode = isAgent
        goalDigest = digest
        deadline = min(limit, tick.advanced(by: .milliseconds(next.expires - wall)))
    }
}
#endif
