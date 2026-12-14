import Foundation
import FoundationModels

@Generable
enum Relevance {
    case clearlyRelevant
    case unrelatedOrUncertain
}

@Generable
struct Assessment {
    @Guide(description: "In under 15 words, identify both activities and whether the note applies. Shared adjectives alone are insufficient.")
    var sharedIntent: String
    @Guide(description: "Is the previous note useful for the current request?")
    var relevance: Relevance
}

struct Pair: Decodable {
    let instruction: String
    let request: String
}

func send(_ token: String) {
    FileHandle.standardOutput.write(Data((token + "\n").utf8))
}

let model = SystemLanguageModel.default
guard model.availability == .available else { exit(2) }
send("READY")
while let line = readLine() {
    do {
        let pair = try JSONDecoder().decode(Pair.self, from: Data(line.utf8))
        let session = LanguageModelSession(model: model, tools: [], instructions: pair.instruction)
        let result = try await session.respond(to: pair.request, generating: Assessment.self,
            options: GenerationOptions(sampling: .greedy, maximumResponseTokens: 96))
        switch result.content.relevance {
        case .clearlyRelevant: send("A")
        case .unrelatedOrUncertain: send("S")
        }
    } catch { send("ERROR") }
}
