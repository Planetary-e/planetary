import Foundation
import AVFoundation

// Render to a file only, using the default installed voice for each locale.
let synth = AVSpeechSynthesizer()
let prompts = try JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath:"speech.json"))) as! [[String:String]]
for item in prompts {
    let path = item["path"]!
    let speech = AVSpeechUtterance(string:item["rendered"]!)
    speech.voice = AVSpeechSynthesisVoice(language: item["lang"]=="en" ? "en-US" : "es-ES")
    guard let voice = speech.voice else { fatalError("Missing voice") }
    let clock = { ProcessInfo.processInfo.systemUptime }
    var pcm = Data()
    var rate = 0.0
    var first = 0.0
    var finished = false
    let start = clock()
    synth.write(speech) { buffer in
        guard let b = buffer as? AVAudioPCMBuffer, b.frameLength>0 else { finished=true; return }
        if first==0 { first=clock() }
        precondition(b.format.channelCount==1 && b.floatChannelData != nil)
        rate=b.format.sampleRate
        pcm.append(Data(bytes:b.floatChannelData![0],count:Int(b.frameLength)*4))
    }
    while !finished && clock()-start<20 { RunLoop.current.run(until: Date(timeIntervalSinceNow:0.001)) }
    let end=clock()
    precondition(finished && pcm.count>0)
    try pcm.write(to: URL(fileURLWithPath:"native/"+path+".pcm"))
    let result:[String:Any]=["path":path,"voice":voice.name,"seconds":Double(pcm.count)/4/rate,"rate":rate,"ms":(end-start)*1000,"first_ms":(first-start)*1000]
    print(String(data:try JSONSerialization.data(withJSONObject:result),encoding:.utf8)!)
    fflush(stdout)
}
