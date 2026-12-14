import Foundation
import FoundationModels

struct Input: Decodable {
    let instruction: String
    let request: String
    let choices: [String: String]
}

let model = SystemLanguageModel.default
guard model.availability == .available else { exit(2) }
func send(_ token: String) {
    FileHandle.standardOutput.write(Data((token + "\n").utf8))
}
send("READY")
while let line = readLine() {
    do {
        let input = try JSONDecoder().decode(Input.self, from: Data(line.utf8))
        let choices = ["A", "B", "C", "D", "S"].map { $0 + " " + (input.choices[$0] ?? "") }
        let session = LanguageModelSession(model: model, tools: [], instructions:
            input.instruction + " Return just the single uppercase letter.")
        let response = try await session.respond(to: "Request: " + input.request + "\n" + choices.joined(separator: "\n") + "\nChoice:", options: GenerationOptions(sampling: .greedy, maximumResponseTokens: 6))
        let value = response.content.trimmingCharacters(in: .whitespacesAndNewlines)
        send(choices.contains(where: { String($0.prefix(1)) == value }) ? value : "INVALID")
    } catch { send("ERROR") }
}
