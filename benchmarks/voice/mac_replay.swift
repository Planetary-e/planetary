import AVFoundation

// The driver sees only a synthetic WAV path and its language, never the expected text.
@main
struct Replay {
    static func main() throws {
        let args = CommandLine.arguments
        let tiny = URL(fileURLWithPath:args[1])
        let runtime = URL(fileURLWithPath:args[2])
        let requests = try String(contentsOfFile:"clips.tsv",encoding:.utf8)
        let step = DispatchSemaphore(value:0)
        for lang in ["en","es"] {
            let worker = SpeechWorker(folder:runtime,language:lang,role:"listen")!
            defer { worker.stop() }
            for line in requests.split(separator:"\n") {
                let row = line.split(separator:"\t")
                if row[0] != lang { continue }
                let wav = try AVAudioFile(forReading:URL(fileURLWithPath:String(row[1])))
                precondition(wav.processingFormat.sampleRate == 16000 && wav.processingFormat.channelCount == 1)
                let buffer = AVAudioPCMBuffer(pcmFormat:wav.processingFormat,frameCapacity:AVAudioFrameCount(wav.length))!
                try wav.read(into:buffer)
                let pcm = buffer.floatChannelData![0]
                let decoder = VoiceDecoder(folder:tiny,language:lang)!
                for i in stride(from:0,to:Int(buffer.frameLength),by:1280) {
                    precondition(decoder.push(pcm+i,count:min(1280,Int(buffer.frameLength)-i)))
                }
                let raw = decoder.finish()!
                let start = ProcessInfo.processInfo.systemUptime
                worker.request("final",samples:Array(UnsafeBufferPointer(start:pcm,count:Int(buffer.frameLength)))) { event in
                    let final = event!["text"] as! String
                    let ms = (ProcessInfo.processInfo.systemUptime-start)*1000
                    let record: [String:Any] = ["path":String(row[1]),"tiny":raw,"parakeet":final,"ms":ms,
                        "held":VoiceTiming.review(raw,final)]
                    print(String(data:try! JSONSerialization.data(withJSONObject:record),encoding:.utf8)!)
                    step.signal()
                }
                precondition(step.wait(timeout:.now()+60) == .success)
            }
        }
        let rows = try String(contentsOfFile:"scores.tsv",encoding:.utf8)
        for line in rows.split(separator:"\n") {
            let f = line.split(separator:"\t")
            print(VoiceTiming.wait(acoustic:Double(f[0])!,semantic:Double(f[1])!,guardMs:0))
        }
    }
}
