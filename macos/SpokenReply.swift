import AVFoundation

// One player per reply, on the same engine as the echo-cancelled microphone.
// Every callback is tied to this instance. Cancellation drops queued buffers.
@MainActor
final class SpokenReply {
    private let node = AVAudioPlayerNode()
    private let engine: AVAudioEngine
    private let speaker: SpeechWorker
    private let completed: (Bool)->Void
    private var stopped = false, rendered = false
    // Text offsets use the web view's UTF-16 units. Rendering ahead or
    // stopping the node must never advance the acknowledged audio prefix.
    private let length: Int
    private var scheduled = 0, pending = Set<Int>()
    private var phrases = [(through:Int,end:Int)]()
    private(set) var played = 0
    private var remaining: String
    init(engine: AVAudioEngine, speaker: SpeechWorker, text: String, completed: @escaping (Bool)->Void) {
        self.engine = engine
        self.speaker = speaker
        self.remaining = text
        self.length = text.utf16.count
        self.completed = completed
        engine.attach(node)
        engine.connect(node,to:engine.mainMixerNode,format:AVAudioFormat(standardFormatWithSampleRate:24000,channels:1))
    }
    // Only this reply's player changes gain. System volume remains untouched.
    func reduceVolume(_ reduced: Bool) {
        guard !stopped else { return }
        node.volume = reduced ? 0.22 : 1
    }
    var gain: Float { node.volume }

    func start() {
        guard engine.isRunning else { finish(false); return }
        render()
    }
    private func render() {
        let prefix = remaining.prefix(380)
        // Let the first sentence start quickly. Group subsequent fragments so
        // lists and repeated punctuation cannot create one request per word.
        let boundary = prefix.indices.dropFirst(scheduled == 0 ? 0 : 40).first { index in
            let next = remaining.index(after:index)
            return ".!?".contains(remaining[index]) && next < remaining.endIndex && remaining[next].isWhitespace
        }
        let end = boundary.map { remaining.index(after:$0) } ?? (prefix.count == remaining.count ? prefix.endIndex :
            prefix.lastIndex(where:{$0.isWhitespace}).map { remaining.index(after:$0) } ?? prefix.endIndex)
        let phrase = String(remaining[..<end])
        let offset = length - remaining[end...].utf16.count
        remaining = String(remaining[end...].drop(while:{ $0.isWhitespace }))
        let before = scheduled
        speaker.request("render",text:phrase,chunk:{ [weak self] data,_ in
            DispatchQueue.main.async { self?.schedule(data) }
        },done:{ [weak self] result in
            DispatchQueue.main.async {
                guard let self, !self.stopped else { return }
                guard result?["done"] as? Bool == true, self.scheduled > before else { self.finish(false); return }
                self.phrases.append((self.scheduled,offset))
                self.rendered = true
                self.advance()
            }
        })
    }
    private func schedule(_ data: Data) {
        guard !stopped else { return }
        let count = AVAudioFrameCount(data.count / 4)
        guard count > 0, let out = AVAudioPCMBuffer(pcmFormat:node.outputFormat(forBus:0),frameCapacity:count),
              let samples = out.floatChannelData, engine.isRunning else { finish(false); return }
        out.frameLength = count
        data.copyBytes(to:UnsafeMutableRawBufferPointer(start:samples[0],count:data.count))
        scheduled += 1
        let sequence = scheduled
        pending.insert(sequence)
        node.scheduleBuffer(out,completionCallbackType:.dataPlayedBack) { [weak self] _ in
            DispatchQueue.main.async {
                guard let self, !self.stopped else { return }
                self.pending.remove(sequence)
                self.advance()
            }
        }
        if !node.isPlaying { node.play() }
    }
    private func advance() {
        while let first = phrases.first, first.through < (pending.min() ?? Int.max) {
            played = phrases.removeFirst().end
        }
        guard rendered else { return }
        if remaining.isEmpty {
            if pending.isEmpty { finish(true) }
        } else if pending.count <= 4 {
            rendered = false
            render()
        }
    }
    private func finish(_ ok: Bool) { cancel(); completed(ok) }
    func cancel() {
        guard !stopped else { return }
        stopped = true
        node.stop()
    }
}
