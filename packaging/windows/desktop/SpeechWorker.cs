using System.Diagnostics;
using System.Text;
using System.Text.Json;

// One private process per role and foreground session. Never send audio to the node.
internal sealed class SpeechWorker : IDisposable {
    readonly Process process;
    readonly Task ready;
    readonly CancellationTokenSource lifetime=new();
    public SpeechWorker(string role,string language) {
        string path=Path.Combine(AppContext.BaseDirectory,"Speech");
        var info=new ProcessStartInfo(Path.Combine(path,"python","python.exe")){
            WorkingDirectory=path,UseShellExecute=false,CreateNoWindow=true,
            RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,
            StandardInputEncoding=new UTF8Encoding(false),StandardOutputEncoding=Encoding.UTF8
        };
        info.Environment.Clear();
        foreach(string key in new[]{"SystemRoot","TEMP","TMP","LOCALAPPDATA","USERPROFILE"})
            info.Environment[key]=Environment.GetEnvironmentVariable(key);
        info.Environment["PATH"]=Environment.SystemDirectory;
        foreach(string arg in new[]{"-I","-B","-X","utf8","speech.py",role,language})info.ArgumentList.Add(arg);
        process=Process.Start(info)!;
        process.BeginErrorReadLine();
        ready=Ready();
    }
    async Task Ready(){
        if(!(await Read()).GetProperty("ready").GetBoolean())throw new InvalidDataException();
    }
    public async Task<JsonElement> Read(){
        var line=await process.StandardOutput.ReadLineAsync(lifetime.Token).AsTask().WaitAsync(TimeSpan.FromSeconds(60));
        if(line is null||line.Length>4000000)throw new InvalidDataException();
        return JsonSerializer.Deserialize<JsonElement>(line);
    }
    public async Task<JsonElement> Request(object request){
        await ready;
        await process.StandardInput.WriteLineAsync(JsonSerializer.Serialize(request)).WaitAsync(TimeSpan.FromSeconds(10));
        return await Read();
    }
    public void Dispose(){
        lifetime.Cancel();
        try{if(!process.HasExited)process.Kill(true);}catch(InvalidOperationException){}
        process.Dispose();
        lifetime.Dispose();
    }
}
