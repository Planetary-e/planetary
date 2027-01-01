import AVFoundation
import Foundation

// A decoder belongs to one turn. Only the serial recognition queue touches it.
final class VoiceDecoder {
    private let model: OpaquePointer
    private let session: OpaquePointer
    private var committed = "", partial = ""
    private(set) var quiet = 0, duration = 0, generation = 0, voiced = 0
    private(set) var guardMs = 0
    var text: String { (committed + partial).trimmingCharacters(in: .whitespacesAndNewlines) }
    var exhausted: Bool { duration >= 16000 * (text.isEmpty ? 20 : 90) }

    init?(folder: URL, language: String) {
        guard ["es","en"].contains(language) else { return nil }
        let file = folder.appendingPathComponent(language == "es" ? "en-es.tzf" : "en-ru.tzf")
        var error = [CChar](repeating: 0, count: 512)
        guard let model = tinyasr_load_file(file.path, folder.appendingPathComponent("vad.onnx").path, &error, 512) else { return nil }
        tinyasr_set_threads(model, 4)
        guard let session = tinyasr_session_new(model, language, nil, 4, 0, &error, 512) else {
            tinyasr_free(model)
            return nil
        }
        self.model = model
        self.session = session
    }
    deinit { tinyasr_session_free(session); tinyasr_free(model) }

    private func words(_ value: Any?) -> String {
        (value as? [[String:Any]] ?? []).map {
            ($0["join"] as? Bool == true ? "" : " ") + ($0["text"] as? String ?? "")
        }.joined()
    }
    private func consume(_ pointer: UnsafePointer<CChar>?) -> Bool {
        guard let pointer, let events = try? JSONSerialization.jsonObject(with: Data(bytes:pointer, count:strlen(pointer))) as? [[String:Any]] else { return false }
        for e in events {
            switch e["type"] as? String {
            case "commit": committed += words(e["words"]); partial = ""
            case "replace": committed = words(e["words"]); partial = ""
            case "partial": partial = words(e["open"]) + words(e["tail"])
            default: break
            }
        }
        return true
    }
    func push(_ samples: UnsafePointer<Float>, count: Int) -> Bool {
        // Inspect short windows so a word at the edge of a buffer resets the pause.
        for i in stride(from: 0, to: count, by: 320) {
            let n = min(count-i,320)
            var power: Float = 0
            for j in i..<(i+n) { power += samples[j]*samples[j] }
            if power < Float(n)*0.000064 { quiet += n }
            else {
                if quiet >= 4000 && !text.isEmpty {
                    guardMs = max(guardMs,min(2200,quiet/16 + 100))
                }
                quiet = 0; generation += 1; voiced += n
            }
        }
        duration += count
        return consume(tinyasr_session_push(session, samples, count))
    }
    func finish() -> String? {
        guard consume(tinyasr_session_finish(session)) else { return nil }
        partial = ""
        return committed.trimmingCharacters(in: .whitespacesAndNewlines)
    }
}

// While Pocket is talking only Silero needs a live stream. Keep enough audio
// for the onset and pending detector calls, then expand only during a burst.
// Transcription starts after confirmation, never on a volume dip alone.
struct PlaybackBuffer {
    private(set) var samples = [Float]()
    private(set) var elapsed = 0

    mutating func append(_ pcm: [Float], lowered: Bool) {
        elapsed += pcm.count
        samples.append(contentsOf:pcm)
        trim(lowered:lowered)
    }

    mutating func trim(lowered: Bool) {
        let limit = lowered ? 32000 : 10240 // 2 seconds or 640 ms at 16 kHz.
        if samples.count > limit { samples.removeFirst(samples.count-limit) }
    }
}

// Limit work queued by the audio tap. Missing audio invalidates the turn.
final class VoiceInput: @unchecked Sendable {
    private let queue = DispatchQueue(label:"planetary.speech",qos:.userInitiated)
    private let slots = DispatchSemaphore(value:12)
    private var decoder: VoiceDecoder?
    private var worker: SpeechWorker?
    private var audio = [Float]()
    private var scored = -1, prepared = -1, delay = 2800
    private var scoredText = ""
    private var candidate: String?
    private var active = false
    private var floor = 0
    private var pauseTiming = PauseTiming()
    private var inFlight = false
    private var playback: ((PlaybackActivity.Action) -> Void)?
    private var playbackClosed = false
    private var activity = PlaybackActivity()
    private var overlap = PlaybackBuffer()
    private var requests = 0, pendingSamples = 0

    // The local worker processes frames in order. Discard delayed decisions
    // if the queue backs up, and restore normal volume on detector failure.
    private func duringPlayback(_ pcm: [Float], error: @escaping ()->Void) {
        guard let worker, playback != nil else { return }
        guard !pcm.isEmpty else { return }
        guard pendingSamples + pcm.count <= 4096 else { endActivity(unavailable:true); return }
        overlap.append(pcm,lowered:activity.action == .quieter)
        let count = pcm.count
        requests += 1
        pendingSamples += count
        let sent = ProcessInfo.processInfo.systemUptime
        worker.request(requests == 1 ? "beginActivity" : "activity", samples:pcm) { [weak self] result in
            guard let self else { return }
            self.queue.async {
                guard let notify = self.playback else { return }
                self.pendingSamples -= count
                guard ProcessInfo.processInfo.systemUptime - sent < 0.3,
                      let frames = result?["frames"] as? [Double],
                      frames.count <= 8, frames.allSatisfy({ (0...1).contains($0) })
                else { self.endActivity(unavailable:true); return }
                for score in frames {
                    let before = self.activity.action
                    let action = self.activity.observe(score)
                    guard before != action else { continue }
                    if action == .normal { self.overlap.trim(lowered:false) }
                    notify(action)
                    if action == .interrupt {
                        self.audio = self.overlap.samples
                        self.endActivity()
                        // The serial queue includes samples that arrived while
                        // Silero was running. Feed each sample exactly once.
                        guard let decoder = self.decoder else { return }
                        let ok = self.audio.withUnsafeBufferPointer { pcm in
                            guard let start = pcm.baseAddress else { return false }
                            for i in stride(from:0,to:pcm.count,by:1280) {
                                if !decoder.push(start+i,count:min(1280,pcm.count-i)) { return false }
                            }
                            return true
                        }
                        if !ok { error() }
                        return
                    }
                }
            }
        }
    }

    private func endActivity(unavailable: Bool = false) {
        guard let notify = playback else { return }
        playback = nil
        overlap = PlaybackBuffer()
        playbackClosed = activity.action != .interrupt
        if unavailable { notify(.unavailable) }
        else if activity.action == .quieter { notify(.normal) }
        if requests > 0 { worker?.request("endActivity") { _ in } }
    }
    func endPlayback() { queue.async { self.endActivity() } }

    // A resumption invalidates both the decision and any prepared transcript.
    // The full audio never leaves these local processes.
    private func consider(_ decoder: VoiceDecoder) -> Bool {
        let version = decoder.generation, gap = decoder.quiet/16
        let caption = decoder.text
        guard let worker, version > 0, gap >= 220, !caption.isEmpty else { return false }
        let guardMs = decoder.guardMs
        if !inFlight && (scored != version || scoredText != caption) {
            scored = version; scoredText = caption; delay = 2800
            active = false; inFlight = true
            prepared = -1; candidate = nil
            worker.request("turn",text:caption,samples:Array(audio.suffix(128000))) { [weak self] response in
                guard let self else { return }
                self.queue.async {
                    self.inFlight = false
                    guard self.decoder?.generation == version, self.decoder?.text == caption,
                          let acoustic = response?["acoustic"] as? Double,
                          let semantic = response?["semantic"] as? Double,
                          let wait = self.pauseTiming.wait(generation:version, acoustic:acoustic,
                                  semantic:semantic, guardMs:guardMs, sessionFloor:self.floor)
                    else { return }
                    self.delay = wait
                    self.active = true
                }
            }
        }
        let current = scored == version && scoredText == caption && active
        // Hide local decoding under the last part of the wait. No speculative chat call.
        if current && !inFlight && gap >= delay-350 && prepared != version {
            prepared = version; candidate = nil; inFlight = true
            worker.request("final",samples:audio) { [weak self] response in
                guard let self else { return }
                self.queue.async {
                    self.inFlight = false
                    if self.decoder?.generation == version && self.decoder?.text == caption {
                        self.candidate = response?["text"] as? String
                    }
                }
            }
        }
        return current && gap >= delay
    }
    private var ready = false
    private var converter: AVAudioConverter?
    private let output = AVAudioFormat(standardFormatWithSampleRate:16000,channels:1)!
    func load(_ language: String, worker: SpeechWorker, floor: Int = 0, playback: ((PlaybackActivity.Action) -> Void)? = nil, folder: URL = Bundle.main.resourceURL!.appendingPathComponent("Voice"), ready: @escaping (Bool)->Void) {
        queue.async {
            self.worker = worker; self.floor = floor; self.playback = playback
            self.decoder = VoiceDecoder(folder:folder,language:language)
            ready(self.decoder != nil)
        }
    }
    func tap(_ buffer: AVAudioPCMBuffer, update: @escaping (String,Bool,Bool)->Void, error: @escaping ()->Void) {
        guard slots.wait(timeout:.now()) == .success else { error(); return }
        guard let copy = AVAudioPCMBuffer(pcmFormat:buffer.format,frameCapacity:buffer.frameLength) else {
            slots.signal(); error(); return
        }
        copy.frameLength = buffer.frameLength
        let src = UnsafeMutableAudioBufferListPointer(buffer.mutableAudioBufferList)
        let dst = UnsafeMutableAudioBufferListPointer(copy.mutableAudioBufferList)
        for i in src.indices { memcpy(dst[i].mData!,src[i].mData!,Int(src[i].mDataByteSize)) }
        queue.async {
            defer { self.slots.signal() }
            guard let decoder = self.decoder, !self.playbackClosed else { return }
            if self.converter == nil { self.converter = AVAudioConverter(from:copy.format,to:self.output) }
            let capacity = AVAudioFrameCount(ceil(Double(copy.frameLength)*16000/copy.format.sampleRate))+64
            guard let converter = self.converter, converter.inputFormat == copy.format,
                  let out = AVAudioPCMBuffer(pcmFormat:self.output,frameCapacity:capacity) else { error(); return }
            var consumed = false
            let status = converter.convert(to:out,error:nil) { _, flag in
                if consumed { flag.pointee = .noDataNow; return nil }
                consumed = true; flag.pointee = .haveData; return copy
            }
            guard status != .error, let samples = out.floatChannelData else { error(); return }
            let frame = UnsafeBufferPointer(start:samples[0],count:Int(out.frameLength))
            if self.playback != nil {
                self.duringPlayback(Array(frame),error:error)
                guard !self.playbackClosed else { return }
                // Preserve the existing no-transcript listening limit.
                if self.overlap.elapsed >= 16000 * 20 { self.endActivity(unavailable:true) }
                else { update("",false,false) }
                return
            }
            guard decoder.push(samples[0], count:frame.count) else { error(); return }
            self.audio.append(contentsOf:frame)
            self.ready = self.consider(decoder)
            update(decoder.text,self.ready,decoder.exhausted)
        }
    }
    func finish(_ done: @escaping (String?,String?,Bool,Int)->Void) {
        queue.async {
            guard let decoder = self.decoder, let worker = self.worker else { done(nil,nil,false,0); return }
            let ready = self.ready
            let current = self.prepared == decoder.generation && self.scoredText == decoder.text
            let raw = decoder.finish()
            let guardMs = decoder.guardMs
            self.decoder = nil
            if current, let final = self.candidate {
                done(raw,final,ready,guardMs)
            } else {
                worker.request("final",samples:self.audio) { result in
                    done(raw,result?["text"] as? String,ready,guardMs)
                }
            }
            self.audio.removeAll()
        }
    }
}

@MainActor
final class MacVoice: NSObject, AVSpeechSynthesizerDelegate {
    private var id = "", state = "idle", text = "", language = ""
    private var ready = false
    private var engine: AVAudioEngine?
    private var input: VoiceInput?
    private var timer: Timer?
    private var polled = Date(), lastAudio = Date()
    private let synthesizer: AVSpeechSynthesizer
    private var utterance: AVSpeechUtterance?

    private var recognizer: SpeechWorker?, speaker: SpeechWorker?, output: SpokenReply?
    private var voice = "pocket", original = "", caution = ""
    private var floor = 0
    private var interrupted = false, detecting = false
    private var played: Int?
    private let folder = Bundle.main.resourceURL!.appendingPathComponent("Speech")

    init(synthesizer: AVSpeechSynthesizer = AVSpeechSynthesizer()) {
        self.synthesizer = synthesizer
        super.init()
        synthesizer.delegate = self
    }

    func stop() {
        timer?.invalidate(); timer = nil
        id = ""; state = "idle"; text = ""; ready = false; floor = 0
        original = ""; caution = ""
        cancelPlayback()
        played = nil
        stopInput()
        input = nil
        recognizer?.stop(); recognizer = nil
    }
    private func cancelPlayback() {
        if let output { played = output.played }
        output?.cancel(); output = nil
        speaker?.stop(); speaker = nil
        utterance = nil
        if synthesizer.isSpeaking { synthesizer.stopSpeaking(at:.immediate) }
    }
    private func stopInput() {
        input?.endPlayback()
        if let engine {
            if detecting { engine.inputNode.removeTap(onBus:0) }
            detecting = false
            engine.stop()
            self.engine = nil
        }
    }
    // Keep playback and manual interruption available if detection stops.
    private func stopDetection() {
        output?.reduceVolume(false)
        input?.endPlayback()
        if detecting { engine?.inputNode.removeTap(onBus:0) }
        detecting = false
    }
    private func fail(_ reason:String = "failed") {
        let current = id
        stop()
        id = current
        state = reason
    }
    private func attachReply(_ reply: String, to audio: AVAudioEngine, stream: VoiceInput) {
        guard let speaker else { return }
        output = SpokenReply(engine:audio,speaker:speaker,text:reply) { [weak self,weak stream] ok in
            guard let self, let stream, self.input === stream, self.state == "speaking" else { return }
            self.played = self.output?.played
            self.output = nil; self.stopInput(); self.input = nil
            self.state = ok ? "spoken" : "noVoice"
        }
    }
    // Called only before rendering starts. A failed echo-cancelled graph must
    // never fall back to an unprocessed mic or replay a partly spoken answer.
    private func outputOnly(_ reply: String, stream: VoiceInput) {
        output?.cancel(); output = nil
        stopInput()
        let audio = AVAudioEngine()
        engine = audio
        attachReply(reply,to:audio,stream:stream)
        do {
            guard let output else { fail(); return }
            try audio.start()
            output.start()
        } catch { fail("noVoice") }
    }
    private func listen(reply: String? = nil) {
        played = reply == nil ? nil : 0
        text = ""; original = ""; caution = ""; ready = false; interrupted = false
        state = reply == nil ? "starting" : "speaking"
        let stream = VoiceInput()
        input = stream
        guard let recognizer else { fail(); return }
        let activity: (PlaybackActivity.Action) -> Void = { [weak self,weak stream] action in
            DispatchQueue.main.async {
                guard let self, let stream, self.input === stream, self.state == "speaking", self.detecting else { return }
                switch action {
                case .unavailable: self.stopDetection()
                case .normal: self.output?.reduceVolume(false)
                case .quieter: self.output?.reduceVolume(true)
                case .interrupt:
                    // Keep the overlapping audio in a review-only draft.
                    self.cancelPlayback()
                    self.interrupted = true
                    self.state = "listening"
                }
            }
        }
        stream.load(language,worker:recognizer,floor:floor,playback:reply == nil ? nil : activity) { [weak self,weak stream] ok in
            DispatchQueue.main.async {
                guard let self, let stream, self.input === stream else { return }
                guard ok, AVCaptureDevice.default(for:.audio) != nil else {
                    if let reply { self.outputOnly(reply,stream:stream) }
                    else { self.fail() }
                    return
                }
                let audio = AVAudioEngine()
                // Materialize the mixer before voice processing changes the I/O
                // format. Creating it afterwards can fail on MacBook speakers.
                if reply != nil { _ = audio.mainMixerNode }
                let mic = audio.inputNode
                if let reply {
                    do { try mic.setVoiceProcessingEnabled(true) }
                    catch { self.outputOnly(reply,stream:stream); return }
                    guard mic.isVoiceProcessingEnabled else { self.outputOnly(reply,stream:stream); return }
                }
                let format = mic.outputFormat(forBus:0)
                guard format.sampleRate > 0, format.channelCount > 0 else {
                    if let reply { self.outputOnly(reply,stream:stream) }
                    else { self.fail() }
                    return
                }
                self.engine = audio
                if let reply {
                    self.attachReply(reply,to:audio,stream:stream)
                    guard self.output != nil else { self.fail(); return }
                }
                self.detecting = true
                mic.installTap(onBus:0,bufferSize:reply == nil ? 2048 : 1024,format:nil) { [weak self] buffer,_ in
                    stream.tap(buffer, update:{ [weak self] transcript,endpoint,limit in
                        DispatchQueue.main.async {
                            guard let self, self.input === stream else { return }
                            self.lastAudio = Date()
                            guard self.state == "listening" else { return }
                            self.text = transcript; self.ready = endpoint
                            if limit { self.finish(automatic:false,limit:true) }
                        }
                    }, error:{ [weak self] in
                        DispatchQueue.main.async {
                            guard let self, self.input === stream, self.detecting else { return }
                            if self.state == "speaking" { self.stopDetection() }
                            else { self.fail() }
                        }
                    })
                }
                do {
                    try audio.start()
                    self.lastAudio = Date()
                    if reply == nil { self.state = "listening" }
                    else { self.output?.start() }
                } catch {
                    if let reply { self.outputOnly(reply,stream:stream) }
                    else { self.fail() }
                }
            }
        }
    }
    private func finish(automatic: Bool, limit: Bool = false) {
        guard state == "listening", !automatic || ready else { return }
        state = "finishing"
        stopInput()
        input?.finish { [weak self,weak input] raw,final,stillQuiet,guardMs in
            DispatchQueue.main.async {
                guard let self, let input, self.input === input else { return }
                self.input = nil
                self.floor = max(self.floor,guardMs)
                self.original = raw ?? ""
                self.text = final.flatMap { $0.isEmpty ? nil : $0 } ?? self.original
                if self.interrupted { self.caution = "overlap" }
                else if final?.isEmpty != false { self.caution = "unavailable" }
                else if VoiceTiming.review(self.original,self.text) { self.caution = "check" }
                else if limit || (automatic && !stillQuiet) { self.caution = "paused" }
                self.state = self.caution.isEmpty ? "final" : "draft"
            }
        }
    }
    static func phrase(_ reply: String, language: String) -> AVSpeechUtterance? {
        guard !reply.isEmpty, reply.count <= 4000, ["en","es"].contains(language),
              let voice = AVSpeechSynthesisVoice(language:language == "es" ? "es-ES" : "en-US"),
              voice.identifier.hasPrefix("com.apple.") else { return nil }
        let phrase = AVSpeechUtterance(string:reply)
        phrase.voice = voice
        return phrase
    }
    func command(_ data: [String:String]) -> [String:Any] {
        let idle = ["state":"idle"]
        guard let token = data["id"], UUID(uuidString:token) != nil, let op = data["op"] else { return idle }
        if op == "start" || op == "read" {
            if ["failed","noVoice","reading"].contains(state) { stop() }
            guard id.isEmpty, let lang = data["lang"], ["en","es"].contains(lang) else { return idle }
            if op == "read" {
                // Output only. Never open an input device or authorize "next".
                guard let reply = data["reply"], let phrase = Self.phrase(reply,language:lang)
                else { return ["state":"noVoice"] }
                state = "reading"; utterance = phrase
                synthesizer.speak(phrase)
            } else {
                switch AVCaptureDevice.authorizationStatus(for:.audio) {
                case .notDetermined:
                    // The system dialog takes focus. Don't resume recording from its callback.
                    AVCaptureDevice.requestAccess(for:.audio) { _ in }
                    return ["state":"permission"]
                case .authorized: break
                default: return ["state":"denied"]
                }
                guard let recognizer = SpeechWorker(folder:folder,language:lang,role:"listen") else { return ["state":"failed"] }
                self.recognizer = recognizer
            }
            id = token; language = lang
            timer = Timer.scheduledTimer(withTimeInterval:0.5,repeats:true) { [weak self] _ in
                Task { @MainActor in
                    guard let self else { return }
                    if Date().timeIntervalSince(self.polled) > 4 { self.stop() }
                    else if self.state == "speaking", self.detecting, Date().timeIntervalSince(self.lastAudio) > 3 {
                        self.stopDetection()
                    }
                    else if self.state == "listening", Date().timeIntervalSince(self.lastAudio) > 3 { self.fail() }
                }
            }
            if op == "start" { listen() }
        }
        guard token == id else { return idle }
        polled = Date()
        switch op {
        case "cancel": stop()
        case "cool" where state == "listening":
            speaker?.stop(); speaker = nil
        case "warm" where state == "listening":
            voice = data["voice"] == "system" ? "system" : "pocket"
            if voice == "pocket" && speaker == nil { speaker = SpeechWorker(folder:folder,language:language,role:"speak") }
            if voice == "system" { speaker?.stop(); speaker = nil }
        case "finish": finish(automatic:false)
        case "pause": finish(automatic:true)
        case "next" where state == "spoken": listen()
        case "follow" where state == "final" && recognizer != nil: listen()
        case "speak" where state == "final":
            guard let reply = data["reply"], !reply.isEmpty, reply.count <= 4000 else { return ["state":"noVoice"] }
            voice = data["voice"] == "system" ? "system" : "pocket"
            if voice == "pocket" {
                if speaker == nil { speaker = SpeechWorker(folder:folder,language:language,role:"speak") }
                listen(reply:reply)
                break
            }
            guard let phrase = Self.phrase(reply,language:language) else { return ["state":"noVoice"] }
            state = "speaking"; text = ""; utterance = phrase; played = 0
            synthesizer.speak(phrase)
        case "interrupt" where state == "speaking":
            cancelPlayback(); stopInput(); input = nil
            state = "spoken"
        default: break
        }
        var result: [String:Any] = ["state":state,"text":text,"ready":ready,"original":original,"caution":caution,
                                    "listening":state == "speaking" && detecting]
        result["played"] = output?.played ?? played
        return result
    }
    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        let token = ObjectIdentifier(utterance)
        DispatchQueue.main.async { [weak self] in
            guard let self, self.utterance.map(ObjectIdentifier.init) == token else { return }
            if self.state == "speaking" { self.played = self.utterance?.speechString.utf16.count }
            self.utterance = nil
            if self.state == "reading" { self.stop() }
            else { self.state = "spoken" }
        }
    }
}
