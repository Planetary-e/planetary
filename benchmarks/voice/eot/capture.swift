import Foundation

// Only audio and language are visible to the streaming decoder.
@main struct Capture {
    static func main() throws {
        let args = CommandLine.arguments
        let tiny = URL(fileURLWithPath:args[1])
        let tasks = try String(contentsOfFile:"tasks.tsv", encoding:.utf8)
        for line in tasks.split(separator:"\n") {
            try autoreleasepool {
                let row = line.split(separator:"\t")
                let h = String(row[0])
                let decoder = VoiceDecoder(folder:tiny,language:String(row[1]))!
                var bytes = try Data(contentsOf:URL(fileURLWithPath:h+".pcm"))
                bytes.append(Data(count:4*16000*4))
                try bytes.withUnsafeBytes { buf in
                    let pcm = buf.bindMemory(to:Float.self)
                    var events = [[Any]]()
                    var version = -1, caption = "", last = 0, interrupt = 0
                    for j in stride(from:0,to:pcm.count-1279,by:1280) {
                        precondition(decoder.push(pcm.baseAddress!+j,count:1280))
                        let t = decoder.duration/16, gap = decoder.quiet/16
                        if interrupt == 0 && VoiceTiming.interrupted(decoder.voiced) && !decoder.text.isEmpty && gap < 500 { interrupt = t }
                        if version != decoder.generation || caption != decoder.text {
                            if last > 0 { events[events.count-1][1] = last; last = 0 }
                            version = decoder.generation
                            caption = decoder.text
                        }
                        if decoder.exhausted { break }
                        if version > 0 && gap >= 220 && !caption.isEmpty {
                            if last == 0 { events.append([t,t,gap,decoder.guardMs,caption]) }
                            last=t
                        }
                    }
                    if last > 0 { events[events.count-1][1] = last }
                    let data = try JSONSerialization.data(withJSONObject:[h,interrupt,events])
                    print(String(data:data,encoding:.utf8)!)
                    fflush(stdout)
                }
            }
        }
    }
}
