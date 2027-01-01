import Foundation

// No transcripts or label files enter the candidate. At most one active worker.
@main struct InterruptionReplay {
    static func main() throws {
        let args = CommandLine.arguments
        let runtime = URL(fileURLWithPath:args[1])
        let worker = SpeechWorker(folder:runtime,language:"en",role:"listen")!
        defer { worker.stop() }
        for directory in args.dropFirst(2) {
            let folder = URL(fileURLWithPath:directory)
            let tasks = try String(contentsOf:folder.appendingPathComponent("tasks.tsv"),encoding:.utf8)
            for task in tasks.split(separator:"\n") {
                let key = String(task.split(separator:"\t")[0])
                let data = try Data(contentsOf:folder.appendingPathComponent(key+".pcm"))
                let samples = data.withUnsafeBytes { Array($0.bindMemory(to:Float.self)) }
                var gate = PlaybackActivity()
                var duck = 0, stop = 0, restore = 0
                let received = DispatchSemaphore(value:0)
                for i in stride(from:0,to:samples.count,by:1024) {
                    let end = min(i+1024,samples.count)
                    worker.request(i == 0 ? "beginActivity" : "activity",samples:Array(samples[i..<end])) { result in
                        for score in result!["frames"] as! [Double] {
                            switch gate.observe(score) {
                            case .unavailable: preconditionFailure("Detector unavailable")
                            case .quieter: if duck == 0 { duck = end / 16 }
                            case .interrupt: if stop == 0 { stop = end / 16 }
                            case .normal: if duck > 0 && restore == 0 { restore = end / 16 }
                            }
                        }
                        received.signal()
                    }
                    precondition(received.wait(timeout:.now()+45) == .success)
                    if stop != 0 { break }
                }
                print(directory,key,duck,stop,restore)
                fflush(stdout)
            }
        }
    }
}
