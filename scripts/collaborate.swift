import Foundation
import FoundationModels

struct Job: Decodable {
    let instructions: String
    let data: String
    let options: Bool?
    let revision: Bool?
    let gap: Bool?
    let measure: Bool?
    let equation: Bool?
}

@Generable
struct Choices {
    @Guide(description: "Does option A satisfy the supplied evidence?") var a: Bool
    @Guide(description: "Does option B satisfy the supplied evidence?") var b: Bool
    @Guide(description: "Does option C satisfy the supplied evidence?") var c: Bool
    @Guide(description: "Give the key measurement or reason in under 18 words.") var evidence: String
}

@Generable
struct Gap: Encodable {
    @Guide(description: "Is a specific necessary fact missing from the answer?")
    var missing: Bool
    @Guide(description: "One short question asking only for the missing fact, or an empty string if complete.")
    var question: String
}

@Generable
struct Equation: Encodable {
    @Guide(description: "Which relationship gives the private quantity? sum for a combined total, difference for an interval, product for equal groups. Use unknown if unclear.", .anyOf(["sum","difference","product","unknown"]))
    var relation: String
    @Guide(description: "Which of the two requested quantities is specified numerically in the contributor's fact?", .anyOf(["first","second","unknown"]))
    var given: String
}

@Generable
struct Measurements: Encodable {
    @Guide(description: "Are both requested quantities determined by the evidence? False if any required fact is missing.")
    var ready: Bool
    @Guide(description: "First requested integer, zero when unknown.")
    var first: Int
    @Guide(description: "Second requested integer, zero when unknown.")
    var second: Int
}

@Generable
struct Revision {
    @Guide(description: "Complete the requested review in under 20 words, citing specific facts.")
    var review: String
    @Guide(description: "One concrete executable plan in at most 36 words. Specify steps in order. If impossible, pause and ask for the missing decision.")
    var plan: String
    @Guide(description: "One specific test or fallback in at most 14 words.")
    var check: String
}

@Generable
struct Advice {
    @Guide(description: "Concrete answer or proposed action in at most 28 words. Keep any relevant option labels.")
    var proposal: String
    @Guide(description: "One short supporting fact from the supplied data. Say unknown if missing.")
    var evidence: String
    @Guide(description: "One remaining uncertainty or clarification question. Say none if resolved.")
    var question: String
}

func send(_ value: String) {
    FileHandle.standardOutput.write(Data((value + "\n").utf8))
}
let model = SystemLanguageModel.default
guard model.availability == .available else { exit(2) }
send("READY")
while let line = readLine() {
    do {
        let job = try JSONDecoder().decode(Job.self, from: Data(line.utf8))
        let session = LanguageModelSession(model: model, tools: [], instructions: job.instructions)
        if job.gap == true {
            let r = try await session.respond(to: job.data, generating: Gap.self,
                options: GenerationOptions(samplingMode: .greedy, maximumResponseTokens: 192)).content
            send(String(decoding: try JSONEncoder().encode(r), as: UTF8.self))
            continue
        }
        if job.equation == true {
            let r = try await session.respond(to: job.data, generating: Equation.self,
                options: GenerationOptions(samplingMode: .greedy, maximumResponseTokens: 192)).content
            send(String(decoding: try JSONEncoder().encode(r), as: UTF8.self))
            continue
        }
        if job.measure == true {
            let r = try await session.respond(to: job.data, generating: Measurements.self,
                options: GenerationOptions(samplingMode: .greedy, maximumResponseTokens: 192)).content
            send(String(decoding: try JSONEncoder().encode(r), as: UTF8.self))
            continue
        }
        if job.revision == true {
            let r = try await session.respond(to: job.data, generating: Revision.self,
                options: GenerationOptions(samplingMode: .greedy, maximumResponseTokens: 192)).content
            let result = try JSONEncoder().encode(["review": r.review, "plan": r.plan, "check": r.check])
            send(String(decoding: result, as: UTF8.self))
            continue
        }
        if job.options == true {
            let value = try await session.respond(to: job.data, generating: Choices.self,
                options: GenerationOptions(samplingMode: .greedy, maximumResponseTokens: 192)).content
            let labels = [(value.a,"A"),(value.b,"B"),(value.c,"C")].filter { $0.0 }.map { $0.1 }
            let result = try JSONEncoder().encode(["proposal": labels.isEmpty ? "X" : labels.joined(separator: ","),
                "evidence": value.evidence, "question": labels.count == 1 ? "Check against the original records." : "Is there enough evidence for one choice?"])
            send(String(decoding: result, as: UTF8.self))
            continue
        }
        let answer = try await session.respond(to: job.data, generating: Advice.self,
            options: GenerationOptions(samplingMode: .greedy, maximumResponseTokens: 192))
        let a = answer.content
        let result = try JSONEncoder().encode(["proposal": a.proposal, "evidence": a.evidence, "question": a.question])
        send(String(decoding: result, as: UTF8.self))
    } catch { send("ERROR") }
}
