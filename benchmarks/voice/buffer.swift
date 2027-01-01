import Foundation
import AVFoundation

// Local audio only. The caller must discard stale results. No sound device,
// file output, speech recognition or recording is used.
struct Request: Decodable { let text, locale: String }
let input = JSONDecoder()
let synth = AVSpeechSynthesizer()
while let line = readLine() {
    let request = try input.decode(Request.self, from: Data(line.utf8))
    precondition(request.text.count <= 512)
    let speech = AVSpeechUtterance(string: request.text)
    let language = request.locale == "es" ? "es-ES" : "en-US"
    guard let voice = AVSpeechSynthesisVoice(language: language) else { fatalError("Voice missing") }
    speech.voice = voice
    var pcm = Data()
    var rate = 0.0
    var finished = false
    let start = ProcessInfo.processInfo.systemUptime
    synth.write(speech) { buffer in
        guard let b = buffer as? AVAudioPCMBuffer, b.frameLength > 0 else { finished = true; return }
        guard let samples = b.floatChannelData, b.format.channelCount == 1 else { fatalError("Unexpected format") }
        rate = b.format.sampleRate
        pcm.append(Data(bytes: samples[0], count: Int(b.frameLength) * 4))
    }
    while !finished && ProcessInfo.processInfo.systemUptime - start < 10 {
        RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.001))
    }
    precondition(finished && rate > 0 && !pcm.isEmpty)
    let first = pcm.withUnsafeBytes { bytes in
        bytes.bindMemory(to: Float.self).firstIndex(where: { abs($0) > 0.01 })
    }
    guard let first else { fatalError("Empty speech") }
    print("\(Int(rate)) \(pcm.dropFirst(4 * first).base64EncodedString())")
    fflush(stdout)
}
