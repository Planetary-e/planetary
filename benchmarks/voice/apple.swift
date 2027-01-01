import Foundation
import Speech
import AVFoundation

// The fixture tells each engine the language. Never download a language or request microphone access.
if #available(macOS 26, *) {
    for lang in ["en_US", "es_ES"] {
        let locale = Locale(identifier: lang)
        guard await SpeechTranscriber.installedLocales.contains(where: { $0.identifier == lang }) else { continue }
        let rows = try JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath:"inputs.json"))) as! [[String:String]]
        for row in rows where lang.hasPrefix(row["lang"]!) {
            let path = row["path"]!
            let file = try AVAudioFile(forReading: URL(fileURLWithPath:path))
            let start = ProcessInfo.processInfo.systemUptime
            let module = SpeechTranscriber(locale:locale, preset:.transcription)
            let analyzer = SpeechAnalyzer(modules:[module])
            let task = Task {
                var text = ""
                for try await part in module.results { text += String(part.text.characters) }
                return text
            }
            try await analyzer.start(inputAudioFile:file,finishAfterFile:true)
            let output = try await task.value
            let ms = (ProcessInfo.processInfo.systemUptime-start)*1000
            let result:[String:Any] = ["path":path,"ms":ms,"raw":output]
            print(String(data:try JSONSerialization.data(withJSONObject:result),encoding:.utf8)!)
            fflush(stdout)
        }
    }
}
