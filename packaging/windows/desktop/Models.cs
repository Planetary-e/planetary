using System.Security.Cryptography;

internal static class Models {
    record Asset(string Location,string Url,string Hash);
    static readonly Asset runtime=new("exp030/runtime.zip",
        "https://github.com/ggml-org/llama.cpp/releases/download/b13331/llama-b13331-bin-win-cpu-x64.zip",
        "0bd6766ed70482cdc66a5cf51353df63129fdf85d85e963289ad05fcf413ff2f");
    static readonly Asset gemma=new("exp041/gemma-4-E4B-it.gguf",
        "https://huggingface.co/unsloth/gemma-4-E4B-it-GGUF/resolve/bfc15c382204943c3a8fff0c750b94ae2364d7a3/gemma-4-E4B-it-Q4_K_M.gguf",
        "85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87");
    static readonly Asset qwen=new("exp030/Qwen3.5-4B-Q4_K_M.gguf",
        "https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf",
        "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4");
    static async Task Get(string root,Asset asset,Label status,CancellationToken cancel){
        string path=Path.Combine(root,"models",asset.Location);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        bool exists=File.Exists(path);
        string file=exists?path:path+"."+Guid.NewGuid()+".partial";
        try{
            if(!exists){
                using var client=new HttpClient { Timeout=TimeSpan.FromMinutes(45) };
                using var body=await client.GetStreamAsync(asset.Url,cancel);
                await using var target=new FileStream(file,FileMode.CreateNew,FileAccess.Write,FileShare.None,131072,true);
                byte[] buffer=new byte[131072];
                while(true){
                    int n=await body.ReadAsync(buffer,cancel);
                    if(n==0)break;
                    if(target.Length+n>5_000_000_000L)throw new InvalidDataException();
                    await target.WriteAsync(buffer.AsMemory(0,n),cancel);
                    status.Text="Downloading "+Path.GetFileName(path)+" · "+target.Length/1000000+" MB";
                }
            }
            status.Text="Checking "+Path.GetFileName(path);
            await using(var stream=File.OpenRead(file)){
                if(!Convert.ToHexString(await SHA256.HashDataAsync(stream,cancel)).Equals(asset.Hash,StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException();
            }
            if(!exists)File.Move(file,path);
        }finally{if(!exists&&File.Exists(file))File.Delete(file);}
    }
    public static void Show(Form parent,string root){
        using var form=new Form{Text="Planetary · Local AI",ClientSize=new Size(490,210),StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false};
        var info=new Label{Left=20,Top=15,Width=455,Height=105,Text="Choose one model for local CPU inference. Allow 5 GB of disk space and 12 GB of RAM. GitHub and Hugging Face see your download request and IP address. Review the model terms in Start Here. Downloading a model won’t change your AI selection."};
        var status=new Label{Left=20,Top=120,Width=450,Height=30};
        var pick=new ComboBox{Left=20,Top=160,Width=145,DropDownStyle=ComboBoxStyle.DropDownList};
        pick.Items.AddRange(new[]{"Gemma","Qwen"});pick.SelectedIndex=0;
        var start=new Button{Text="Download",Top=156,Left=185,Width=130,Height=32};
        var stop=new Button{Text="Close",Top=156,Left=335,Width=130,Height=32};
        using var cancel=new CancellationTokenSource();
        form.FormClosing+=(_,e)=>{if(!start.Enabled){e.Cancel=true;cancel.Cancel();}};
        stop.Click+=(_,_)=>form.Close();
        start.Click+=async(_,_)=>{
            start.Enabled=pick.Enabled=false;stop.Text="Cancel";
            try{
                await Get(root,runtime,status,cancel.Token);
                await Get(root,pick.SelectedIndex==0?gemma:qwen,status,cancel.Token);
                status.Text="Verified. Quit and reopen Planetary to use "+pick.Text+".";
            }catch(OperationCanceledException){status.Text="Download stopped.";}
            catch(Exception){status.Text="Couldn’t verify the model. Check disk space and connectivity.";}
            finally{start.Enabled=pick.Enabled=true;stop.Text="Close";if(cancel.IsCancellationRequested)form.Close();}
        };
        form.Controls.AddRange(new Control[]{info,status,pick,start,stop});
        form.ShowDialog(parent);
    }
}
