using NAudio.Wave;
using System.Speech.Synthesis;
using System.Text.Json;

internal sealed class Voice {
    Guid session;
    string state="idle",text="",language="en";
    long lease;
    int epoch,played;
    bool ready,overlap,limited,automatic;
    string original="",caution="";
    Turn timing=new();
    WaveInEvent? mic;
    WaveOutEvent? output;
    NAudio.Wave.SampleProviders.VolumeSampleProvider? volume;
    SpeechSynthesizer? system;
    SpeechWorker? listener,reader;
    readonly List<float> samples=new();
    int cursor,lastSpeech,checkedAt;
    bool busy;

    public void Expire(){if(state!="idle"&&Environment.TickCount64>lease)Stop();}
    void Silence(){
        epoch++;
        mic?.Dispose();mic=null;
        output?.Dispose();output=null;volume=null;
        if(busy){listener?.Dispose();listener=null;}
        system?.Dispose();system=null;
        busy=ready=false;
        samples.Clear();
    }
    public void Stop(){
        Silence();
        listener?.Dispose();listener=null;
        reader?.Dispose();reader=null;
        session=default;state="idle";text="";played=0;
    }
    void Fail(int at,string code="failed"){if(epoch==at){Stop();state=code;}}
    object Snapshot()=>new{state,text,ready,played,original,caution,listening=state=="speaking"&&mic!=null};
    public object Handle(JsonElement message,bool smoke){
        var op=message.GetProperty("op").GetString();
        var id=message.GetProperty("id").GetGuid();
        if(id==default||smoke)return new{state="idle"};
        if(op=="start"||op=="read"){
            Stop();
            session=id;timing=new Turn();
            language=message.GetProperty("lang").GetString()=="es"?"es":"en";
        }
        if(id!=session)return new{state="idle"};
        lease=Environment.TickCount64+4000;
        try{
            switch(op){
                case "cancel":Stop();break;
                case "start":Listen();break;
                case "next" when state=="spoken":Listen();break;
                case "follow" when state is "final" or "spoken" or "speaking":Listen();break;
                case "interrupt" when state=="speaking":
                    Silence();reader?.Dispose();reader=null;state="spoken";break;
                case "pause" when state=="listening"&&ready:
                    Finish(true);break;
                case "finish" when state=="listening":
                    Finish(false);
                    break;
                case "read":
                case "speak" when state is "final" or "spoken":
                    var reply=message.GetProperty("reply").GetString()!;
                    if(reply.Length is <1 or >8000)throw new InvalidDataException();
                    Silence();text="";played=0;
                    state=op=="read"?"reading":"speaking";
                    if(op=="read"||message.GetProperty("voice").GetString()=="system")SystemVoice(reply);
                    else {Listen(true);Pocket(epoch,reply);}
                    break;
            }
        }catch(Exception){Fail(epoch,op=="start"?"denied":"failed");}
        return Snapshot();
    }
    void Finish(bool afterPause){
        automatic=afterPause;
        state="finishing";
        mic?.Dispose();mic=null;
        if(!busy)ProcessAudio(epoch);
    }
    void Listen(bool playback=false){
        Silence();
        listener??=new SpeechWorker("listen",language);
        cursor=lastSpeech=checkedAt=0;
        text=original=caution="";
        overlap=limited=automatic=false;
        timing.Begin();
        state=playback?"speaking":"listening";
        int at=epoch;
        mic=new WaveInEvent{WaveFormat=new WaveFormat(16000,16,1),BufferMilliseconds=80};
        var ui=SynchronizationContext.Current!;
        mic.DataAvailable+=(_,e)=>{
            var pcm=new float[e.BytesRecorded/2];
            for(int i=0;i<pcm.Length;i++)pcm[i]=BitConverter.ToInt16(e.Buffer,2*i)/32768f;
            ui.Post(_=>{
                if(epoch!=at||(state!="listening"&&state!="speaking"))return;
                if(state=="speaking"&&samples.Count>=20*16000){
                    mic?.Dispose();mic=null;return;
                }
                if(samples.Count+pcm.Length>90*16000){
                    limited=true;Finish(false);return;
                }
                if(state=="listening"&&pcm.Any(x=>Math.Abs(x)>0.035f))ready=false;
                samples.AddRange(pcm);
                if(!busy)ProcessAudio(at);
            },null);
        };
        mic.RecordingStopped+=(_,e)=>{if(e.Exception!=null)ui.Post(_=>Fail(at,"denied"),null);};
        mic.StartRecording();
    }
    byte[] Audio(int from,int end){
        var pcm=samples.GetRange(from,end-from).ToArray();
        var data=new byte[pcm.Length*4];
        Buffer.BlockCopy(pcm,0,data,0,data.Length);
        return data;
    }
    async void ProcessAudio(int at){
        busy=true;
        try{
            var worker=listener!;
            while(epoch==at){
                if(cursor>=samples.Count){
                    if(state!="finishing")break;
                    if(cursor==0){Stop();return;}
                    var result=await worker.Request(new{op="final",pcm=Audio(0,cursor),captions=true});
                    if(epoch!=at)return;
                    timing.Finish();
                    original=result.GetProperty("original").GetString()!.Trim();
                    text=result.GetProperty("text").GetString()!.Trim();
                    caution=overlap?"overlap":limited||automatic&&!ready?"paused":text.Length==0?"unavailable":
                        Turn.Review(original,text)?"check":"";
                    if(text.Length==0)text=original;
                    busy=false;Silence();state=caution==""?"final":"draft";return;
                }
                bool playing=state=="speaking";
                int end=Math.Min(cursor+4096,samples.Count);
                var resultVAD=await worker.Request(new{op=cursor==0?"beginActivity":"activity",
                    pcm=Audio(cursor,end),captions=!playing});
                if(epoch!=at)return;
                cursor=end;
                if(playing){
                    foreach(var frame in resultVAD.GetProperty("frames").EnumerateArray()){
                        int speech=timing.Playback(frame.GetDouble());
                        if(volume!=null)volume.Volume=speech>=3?0.25f:1f;
                        if(speech>=16){
                            // Drop synthesized audio. Never send overlapping input automatically.
                            reader?.Dispose();reader=null;
                            output?.Dispose();output=null;
                            samples.RemoveRange(0,Math.Max(0,samples.Count-16000));
                            cursor=0;timing.Begin();
                            state="listening";overlap=true;
                            break;
                        }
                    }
                    continue;
                }
                text=resultVAD.GetProperty("text").GetString()!.Trim();
                if(resultVAD.GetProperty("frames").EnumerateArray().Any(f=>f.GetDouble()>=0.5)){
                    lastSpeech=end;timing.Heard(end);ready=false;
                }
                if(state=="finishing")continue;
                if(text.Length==0&&end>20*16000){Stop();return;}
                if(text.Length==0||lastSpeech==0||end-lastSpeech<16000||end-checkedAt<6400||samples.Count-end>4096)continue;
                checkedAt=end;
                var turn=await worker.Request(new{op="turn",pcm=Audio(0,end),text});
                if(epoch!=at)return;
                int wait=timing.Delay(turn.GetProperty("acoustic").GetDouble(),turn.GetProperty("semantic").GetDouble());
                ready=end-lastSpeech>=16*wait&&samples.Count==end;
            }
        }catch(Exception){Fail(at);}
        finally{if(at==epoch)busy=false;}
    }
    void SystemVoice(string reply){
        int at=epoch;
        system=new SpeechSynthesizer();
        var installed=system.GetInstalledVoices().FirstOrDefault(v=>v.Enabled&&v.VoiceInfo.Culture.TwoLetterISOLanguageName==language);
        if(installed==null){Fail(at,"noVoice");return;}
        system.SelectVoice(installed.VoiceInfo.Name);
        var ui=SynchronizationContext.Current!;
        system.SpeakCompleted+=(_,e)=>ui.Post(_=>{
            if(at!=epoch)return;
            state=e.Error!=null?"noVoice":state=="reading"?"idle":"spoken";
            system?.Dispose();system=null;
        },null);
        system.SpeakAsync(reply);
    }
    async void Pocket(int at,string reply){
        try{
            var worker=reader??=new SpeechWorker("speak",language);
            var buffer=new BufferedWaveProvider(WaveFormat.CreateIeeeFloatWaveFormat(24000,1)){BufferDuration=TimeSpan.FromSeconds(10)};
            output=new WaveOutEvent();
            volume=new NAudio.Wave.SampleProviders.VolumeSampleProvider(buffer.ToSampleProvider());
            output.Init(volume);
            output.Play();
            while(played<reply.Length){
                int end=Math.Min(played+320,reply.Length);
                if(end<reply.Length){
                    int space=reply.LastIndexOf(' ',end-1,end-played);
                    if(space>played)end=space+1;
                    else if(char.IsHighSurrogate(reply[end-1]))end--;
                }
                var part=await worker.Request(new{op="render",text=reply[played..end]});
                while(at==epoch&&!part.TryGetProperty("done",out _)){
                    if(part.GetProperty("rate").GetInt32()!=24000)throw new InvalidDataException();
                    var audio=part.GetProperty("audio").GetBytesFromBase64();
                    if(audio.Length>buffer.BufferLength)throw new InvalidDataException();
                    while(at==epoch&&buffer.BufferedBytes+audio.Length>buffer.BufferLength)await Task.Delay(50);
                    if(at!=epoch||overlap)return;
                    buffer.AddSamples(audio,0,audio.Length);
                    part=await worker.Read();
                }
                while(at==epoch&&buffer.BufferedBytes>0)await Task.Delay(50);
                await Task.Delay(320);
                if(at!=epoch||overlap)return;
                played=end;
            }
            Silence();state="spoken";
        }catch(Exception){if(!overlap)Fail(at,"noVoice");}
    }
}
