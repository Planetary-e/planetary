import Foundation

// Score the actual Swift rules on the same streaming observations. No labels.
// The last valid frame for a prefix only determines cancellation in the replay.
@main struct PauseReplay {
    static func main() throws {
        while let line = readLine() {
            let events = try JSONDecoder().decode([[Double]].self, from:Data(line.utf8))
            var policy = PauseTiming()
            var old = -1, candidate = -1
            for event in events {
                let t = Int(event[0]), last = Int(event[1]), gap = Int(event[2])
                let guardMs = Int(event[3]), a = event[4], b = event[5]
                guard t + 80 <= last else { continue }
                // Last voiced instant identifies a silence across caption revisions.
                let wait = policy.wait(generation:t-gap, acoustic:a, semantic:b,
                                       guardMs:guardMs)!
                let original = VoiceTiming.wait(acoustic:a,semantic:b,guardMs:guardMs)
                func decision(_ ms: Int) -> Int {
                    let at = t + max(1,(ms-gap+79)/80)*80
                    return at <= last ? at : -1
                }
                if old < 0 { old = decision(original) }
                if candidate < 0 { candidate = decision(wait) }
                if min(old,candidate) >= 0 { break }
            }
            print(old,candidate)
        }
    }
}
