import Foundation

// A session-scoped, offline process. Audio and captions use anonymous pipes.
// Only the two fixed entry points and the installed stock voices are allowed.
final class SpeechWorker: @unchecked Sendable {
    private let queue = DispatchQueue(label:"planetary.speech.sidecar",qos:.userInitiated)
    private let child = Process()
    private let source = Pipe(), sink = Pipe()
    private let lock = NSLock()
    private var cancelled = false
    private var pending = Data()
    typealias Event = [String:Any]

    init?(folder: URL, language: String, role: String) {
        guard ["listen","speak"].contains(role), ["en","es"].contains(language) else { return nil }
        child.executableURL = URL(fileURLWithPath:"/usr/bin/sandbox-exec")
        child.arguments = ["-f",folder.appendingPathComponent("speech-profile.sb").path,
            folder.appendingPathComponent("python/bin/python3.12").path,"-I","-S","-B",
            folder.appendingPathComponent("speech.py").path,role,language]
        child.currentDirectoryURL = folder
        child.environment = ["PATH":"/usr/bin:/bin","HOME":"/var/empty","LANG":"en_US.UTF-8"]
        child.standardInput = source
        child.standardOutput = sink
        child.standardError = FileHandle.nullDevice
        _ = fcntl(source.fileHandleForWriting.fileDescriptor,F_SETNOSIGPIPE,1)
        do { try child.run() } catch { return nil }
        queue.async { [weak self] in
            guard let self else { return }
            if self.read()?["ready"] as? Bool != true { self.stop() }
        }
        DispatchQueue.global().asyncAfter(deadline:.now()+45) { [weak self] in
            guard let self, !self.loaded else { return }
            self.stop()
        }
    }
    private var didLoad = false
    private var loaded: Bool { lock.withLock { didLoad } }
    private var stopped: Bool { lock.withLock { cancelled } }
    func stop() {
        let first = lock.withLock { let first = !cancelled; cancelled = true; return first }
        if first, child.isRunning { child.terminate() }
    }
    deinit { stop() }

    private func read() -> Event? {
        while !stopped {
            if let end = pending.firstIndex(of:10) {
                let part = pending[..<end]
                pending.removeSubrange(...end)
                guard let obj = try? JSONSerialization.jsonObject(with:part) as? Event else { return nil }
                if obj["ready"] as? Bool == true { lock.withLock { didLoad = true } }
                return obj
            }
            guard pending.count < 1_000_000 else { return nil }
            let bytes = sink.fileHandleForReading.availableData
            guard !bytes.isEmpty else { return nil }
            pending.append(bytes)
        }
        return nil
    }

    func request(_ op: String, text: String = "", samples: [Float] = [],
                 chunk: ((Data,Double)->Void)? = nil, done: @escaping (Event?)->Void) {
        queue.async {
            guard !self.stopped else { done(nil); return }
            var req = ["op":op,"text":text]
            if !samples.isEmpty { req["pcm"] = samples.withUnsafeBytes { Data($0).base64EncodedString() } }
            do {
                var line = try JSONSerialization.data(withJSONObject:req)
                line.append(10)
                try self.source.fileHandleForWriting.write(contentsOf:line)
            } catch { self.stop(); done(nil); return }
            while let obj = self.read() {
                if let encoded = obj["audio"] as? String {
                    guard let chunk, let bytes = Data(base64Encoded:encoded), bytes.count % 4 == 0,
                          let rate = obj["rate"] as? Double, rate == 24000 else { break }
                    chunk(bytes,rate)
                } else {
                    done(obj["error"] == nil ? obj : nil)
                    return
                }
            }
            self.stop(); done(nil)
        }
    }
}

struct VoiceTiming {
    // Silence begins at the last voiced frame. Both specialists must agree
    // to shorten the wait. Conflicting evidence gets the longer guard.
    static func wait(acoustic: Double, semantic: Double, guardMs: Int) -> Int {
        let confidence = min(acoustic,semantic)
        guard (0...1).contains(acoustic), (0...1).contains(semantic) else { return 2800 }
        return max(guardMs,confidence >= 0.9 ? 1500 : confidence >= 0.65 ? 2000 : 2600)
    }
    static func interrupted(_ samples: Int) -> Bool { samples >= 16000 * 18 / 100 }

    static func review(_ original: String, _ final: String) -> Bool {
        func tokens(_ text: String) -> [String] {
            text.folding(options:[.diacriticInsensitive,.caseInsensitive],locale:Locale(identifier:"en_US_POSIX"))
                .replacingOccurrences(of:"’",with:"'").split { !$0.isLetter && !$0.isNumber && $0 != "'" }.map(String.init)
        }
        let a = tokens(original), b = tokens(final)
        if a.isEmpty || b.isEmpty { return true }
        let sensitive = Set("no not never none without cannot cancel stop except zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion half minus point percent nunca jamas tampoco sin excepto cancelar para cero un una uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte treinta cuarenta cincuenta sesenta setenta ochenta noventa cien ciento mil millon menos".split(separator:" ").map(String.init))
        func critical(_ word:String) -> Bool {
            sensitive.contains(word) || word.contains(where:{$0.isNumber}) || word.hasSuffix("n't") ||
                word.hasPrefix("veinti") || word.hasSuffix("cientos") || word.hasSuffix("cientas")
        }
        if a.filter(critical) != b.filter(critical) { return true }
        // Keep decimal, sign, currency and percentage differences visible.
        func amounts(_ s:String) -> [String] {
            s.matches(of: #/[+−\-€$£]?\s*\d+(?:[.,:]\d+)*\s*[%€$£]?/#).map { $0.output.filter { !$0.isWhitespace } }
        }
        return amounts(original) != amounts(final)
    }
}

// Power reduction is reversible. Only sustained speech can stop playback.
// Update on consecutive 32 ms Silero frames, independently of caption latency.
struct PlaybackActivity {
    enum Action { case normal, quieter, interrupt, unavailable }
    private var consecutive = 0, quiet = 0, speech = 0
    private(set) var action = Action.normal

    mutating func observe(_ probability: Double) -> Action {
        guard action != .interrupt else { return action }
        if probability > 0.5 {
            consecutive += 1
            quiet = 0
            if action == .normal && consecutive >= 3 {
                action = .quieter
                speech = consecutive
            } else if action == .quieter {
                speech += 1
            }
            if speech >= 16 { action = .interrupt }
        } else {
            consecutive = 0
            quiet += 1
            if quiet >= 6 { self = PlaybackActivity() }
        }
        return action
    }
}

// The speech generation changes on a voiced frame, not on ASR punctuation edits.
// Remember strong evidence of continuation for the current silence only.
struct PauseTiming {
    private var holdGeneration: Int?

    mutating func wait(generation: Int, acoustic: Double, semantic: Double,
                       guardMs: Int, sessionFloor: Int = 0) -> Int? {
        guard (0...1).contains(acoustic), (0...1).contains(semantic) else { return nil }
        let floor = max(guardMs, sessionFloor)
        if max(acoustic, semantic) < 0.1 { holdGeneration = generation }
        if holdGeneration == generation { return max(floor, 3600) }
        // A speaker who has already resumed after a long pause in this turn
        // gets the cautious wait even if both detectors predict completion.
        // The guard includes 100 ms of margin. Never amplify a previous turn.
        if guardMs >= 1000 { return max(floor, 2600) }
        return VoiceTiming.wait(acoustic:acoustic,semantic:semantic,guardMs:floor)
    }
}
