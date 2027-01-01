import AVFoundation

// Exercise the exact command bridge without playing sound or touching the mic.
private final class SilentReader: AVSpeechSynthesizer {
    var phrase: AVSpeechUtterance?
    override func speak(_ utterance: AVSpeechUtterance) { phrase = utterance }
}

// Exercise the live converter and recognizer with synthetic files, never a microphone.
@main
struct VoiceSmoke {
    @MainActor static func main() throws {
        let reader = SilentReader()
        let voice = MacVoice(synthesizer:reader)
        let first = UUID().uuidString, second = UUID().uuidString
        func send(_ op:String, _ id:String, _ text:String = "") -> String {
            let result = voice.command(["id":id,"op":op,"lang":"en","reply":text])
            precondition(result["listening"] as? Bool != true)
            return result["state"] as! String
        }
        precondition(send("read",first,String(repeating:"x",count:4001))=="noVoice")
        precondition(reader.phrase == nil)
        precondition(send("read",first,"Silver Kite")=="reading")
        let original = reader.phrase!
        precondition(original.speechString=="Silver Kite")
        precondition(send("next",first)=="reading")
        precondition(send("cancel",second)=="idle")
        precondition(send("poll",first)=="reading")
        precondition(send("cancel",first)=="idle")
        precondition(send("read",second,"Next")=="reading")
        voice.speechSynthesizer(reader,didFinish:original)
        RunLoop.main.run(until:Date().addingTimeInterval(0.05))
        precondition(send("poll",second)=="reading")
        voice.speechSynthesizer(reader,didFinish:reader.phrase!)
        RunLoop.main.run(until:Date().addingTimeInterval(0.05))
        precondition(send("next",second)=="idle")
        print("PASS output-only native reader, cancellation, stale completion and no mic continuation")
        let args = CommandLine.arguments
        let folder = URL(fileURLWithPath:args[1])
        precondition(VoiceDecoder(folder:folder,language:"unknown") == nil)
        precondition(VoiceTiming.review("Fifteen euros","Fifty euros"))
        precondition(VoiceTiming.review("No puedo","Puedo"))
        precondition(VoiceTiming.review("Price 1.50","Price 150"))
        precondition(!VoiceTiming.review("Just a test","Just a test."))
        precondition(VoiceTiming.wait(acoustic:0.99,semantic:0.91,guardMs:1900)==1900)
        precondition(VoiceTiming.wait(acoustic:0.99,semantic:0.3,guardMs:0)==2600)
        var timing = PauseTiming()
        func delay(_ generation:Int, _ a:Double, _ b:Double, _ floor:Int = 0) -> Int? {
            timing.wait(generation:generation,acoustic:a,semantic:b,guardMs:floor)
        }
        precondition(delay(1,0.02,0.01)==3600)
        precondition(delay(1,0.99,0.99)==3600) // Caption revision during a hold.
        precondition(delay(2,0.99,0.99)==1500)
        precondition(delay(3,0.99,0.99,2200)==2600)
        precondition(delay(4,0.01,0.99)==2600)
        precondition(delay(5,Double.nan,0.9)==nil)
        precondition(timing.wait(generation:6,acoustic:0.99,semantic:0.99,
                                 guardMs:1100)==2600)
        precondition(timing.wait(generation:7,acoustic:0.99,semantic:0.99,
                                 guardMs:0,sessionFloor:1100)==1500)
        precondition(timing.wait(generation:8,acoustic:0.99,semantic:0.99,
                                 guardMs:0,sessionFloor:1900)==1900)
        var activity = PlaybackActivity()
        for _ in 0..<2 { precondition(activity.observe(0.9) == .normal) }
        precondition(activity.observe(0.75) == .quieter)
        for _ in 0..<6 { _ = activity.observe(0.1) }
        precondition(activity.action == .normal)
        for _ in 0..<15 { precondition(activity.observe(0.9) != .interrupt) }
        precondition(activity.observe(0.9) == .interrupt)
        precondition(activity.observe(0.0) == .interrupt)
        var buffer = PlaybackBuffer()
        buffer.append(Array(repeating:1,count:16000),lowered:false)
        buffer.append(Array(repeating:0,count:10240),lowered:false)
        precondition(buffer.samples.count == 10240 && !buffer.samples.contains(1))
        buffer.append(Array(repeating:2,count:32000),lowered:true)
        precondition(buffer.samples.count == 32000 && buffer.samples.first == 2)
        buffer.trim(lowered:false)
        precondition(buffer.samples.count == 10240)
        let runtime = URL(fileURLWithPath:args[4])
        for (language,path,word) in [("en",args[2],"project"),("es",args[3],"proyecto")] {
            let phrase = MacVoice.phrase(word,language:language)!
            precondition(phrase.voice?.language.hasPrefix(language) == true)
            let synth = AVSpeechSynthesizer()
            let audio = DispatchSemaphore(value:0)
            synth.write(phrase) { buffer in
                if let pcm = buffer as? AVAudioPCMBuffer, pcm.frameLength > 1 { audio.signal() }
            }
            let until = Date().addingTimeInterval(10)
            while audio.wait(timeout:.now()) != .success {
                precondition(Date() < until,"No synthesized reply")
                RunLoop.main.run(until:Date().addingTimeInterval(0.05))
            }
            synth.stopSpeaking(at:.immediate)
            print("PASS local speech synthesis",language)
            let worker = SpeechWorker(folder:runtime,language:language,role:"listen")!
            let pocket = SpeechWorker(folder:runtime,language:language,role:"speak")!
            let rendered = DispatchSemaphore(value:0)
            var speech = Data()
            pocket.request("render",text:word,chunk:{ part,rate in
                precondition(rate == 24000)
                speech.append(part)
            },done:{ event in
                precondition(event?["done"] as? Bool == true)
                rendered.signal()
            })
            let input = VoiceInput()
            let step = DispatchSemaphore(value:0)
            func wait() { precondition(step.wait(timeout:.now()+10) == .success) }
            input.load(language,worker:worker,folder:folder) { ok in precondition(ok); step.signal() }
            wait()
            let file = try AVAudioFile(forReading:URL(fileURLWithPath:path))
            let format = file.processingFormat
            let n = AVAudioFrameCount(format.sampleRate * 0.08)
            let pcm = AVAudioPCMBuffer(pcmFormat:format,frameCapacity:n)!
            // Exercise the real sandbox worker and gain transitions through the tap.
            // As in the app, the recognizer has served a turn before the first reply.
            worker.request("endActivity") { event in
                precondition(event?["done"] as? Bool == true)
                step.signal()
            }
            precondition(step.wait(timeout:.now()+45) == .success)
            let echo = VoiceInput()
            let duck = DispatchSemaphore(value:0), cancel = DispatchSemaphore(value:0)
            echo.load(language,worker:worker,playback:{ action in
                if action == .quieter { duck.signal() }
                if action == .interrupt { cancel.signal() }
            },folder:folder) { ok in precondition(ok); step.signal() }
            wait()
            while file.framePosition < file.length {
                try file.read(into:pcm,frameCount:n)
                echo.tap(pcm,update:{ _,_,_ in step.signal() },error:{fatalError("playback tap failed")})
                wait()
                Thread.sleep(forTimeInterval:0.08)
            }
            precondition(duck.wait(timeout:.now()+2) == .success,"no duck")
            precondition(cancel.wait(timeout:.now()+2) == .success,"no interruption")
            echo.finish { raw,final,_,_ in
                precondition(raw?.lowercased().contains(word) == true,"lost live overlap")
                precondition(final?.lowercased().contains(word) == true,"lost final overlap")
                step.signal()
            }
            wait()
            print("PASS speech during playback",language)

            // A buffer larger than the detector's entire backlog must immediately
            // drop to manual interruption. Never decode that audio as a new turn.
            let overloaded = VoiceInput()
            overloaded.load(language,worker:worker,playback:{ action in
                precondition(action == .unavailable)
                step.signal()
            },folder:folder) { ok in precondition(ok); step.signal() }
            wait()
            let oversized = AVAudioPCMBuffer(pcmFormat:format,frameCapacity:n*5)!
            file.framePosition = 0
            try file.read(into:oversized,frameCount:n*5)
            overloaded.tap(oversized,update:{ _,_,_ in fatalError("stale playback") },
                           error:{fatalError("conversion failed")})
            wait()
            print("PASS manual fallback",language)

            var partial = false, ended = false
            func feed() {
                input.tap(pcm,update:{ text,endpoint,limit in
                    precondition(!limit)
                    partial = partial || !text.isEmpty
                    ended = endpoint
                    step.signal()
                },error:{fatalError("conversion failed")})
                wait()
            }
            func silence(_ frames:Int) {
                pcm.frameLength = n
                pcm.floatChannelData![0].update(repeating:0,count:Int(n))
                for _ in 0..<frames { feed() }
            }
            func speak() throws {
                file.framePosition = 0
                while file.framePosition < file.length {
                    try file.read(into:pcm,frameCount:n)
                    feed()
                    precondition(!ended)
                }
            }
            try speak()
            silence(15)
            precondition(partial && !ended)
            try speak()
            for _ in 0..<120 {
                silence(1)
                if ended { break }
                Thread.sleep(forTimeInterval:0.08)
            }
            precondition(ended)
            input.finish { raw,result,quiet,_ in
                print("Captions",raw ?? "empty")
                print(language,result ?? "empty")
                precondition(quiet && (result?.lowercased().components(separatedBy:word).count ?? 0) >= 3)
                step.signal()
            }
            wait()
            precondition(rendered.wait(timeout:.now()+45) == .success && speech.count > 2400)
            print("PASS Pocket",language,speech.count/4,"samples")
            // Run the same Pocket player in offline mode, with no audio device.
            // Simulate an interruption after nonzero frames and catch late chunks.
            let engine = AVAudioEngine()
            let renderFormat = AVAudioFormat(standardFormatWithSampleRate:24000,channels:1)!
            try engine.enableManualRenderingMode(.offline,format:renderFormat,maximumFrameCount:1024)
            var released = false
            let playback = SpokenReply(engine:engine,speaker:pocket,text:"\(word) \(word) \(word) \(word) \(word)") { _ in
                released = true
            }
            try engine.start()
            playback.start()
            let sample = AVAudioPCMBuffer(pcmFormat:renderFormat,frameCapacity:1024)!
            let timeout = Date().addingTimeInterval(10)
            func render() throws -> Bool {
                RunLoop.main.run(until:Date().addingTimeInterval(0.01))
                let status = try engine.renderOffline(1024,to:sample)
                guard status == .success else { return false }
                let floats = UnsafeBufferPointer(start:sample.floatChannelData![0],count:Int(sample.frameLength))
                return floats.contains { abs($0) > 0.001 }
            }
            while try !render() { precondition(Date()<timeout,"Pocket returned no playable audio") }
            precondition(playback.played == 0,"Part of a phrase was counted as fully played")
            playback.reduceVolume(true)
            precondition(playback.gain > 0 && playback.gain < 0.3)
            playback.reduceVolume(false)
            precondition(playback.gain == 1)
            playback.cancel()
            for _ in 0..<20 {
                let audible = try render()
                precondition(!audible && !released && playback.played == 0)
            }
            let first = "\(word).", second = "\(word) \(word) \(word) \(word)."
            let message = first + " " + second
            let segments = SpokenReply(engine:engine,speaker:pocket,text:message) { ok in
                precondition(ok)
                released = true
            }
            segments.start()
            let deadline = Date().addingTimeInterval(12)
            var prefix = false
            while !released {
                precondition(Date()<deadline,"Pocket playback never completed")
                _ = try render()
                let offset = segments.played
                precondition([0,first.utf16.count,message.utf16.count].contains(offset))
                if offset == first.utf16.count { prefix = true }
            }
            precondition(prefix && segments.played == message.utf16.count)
            print("PASS complete playback boundaries",language)
            engine.stop()
            print("PASS cancelled offline playback",language)
            pocket.stop(); worker.stop()
        }
    }
}
