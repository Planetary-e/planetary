using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Security.Principal;

internal sealed class Desktop : Form {
    readonly WebView2 web=new(){Dock=DockStyle.Fill};
    readonly NotifyIcon tray=new(){Icon=SystemIcons.Application,Text="Planetary"};
    readonly Voice voice=new();
    readonly bool smoke;
    readonly string profile;
    Process? node;
    bool quitting;
    string page="";
    Uri? owner;
    int pending;
    int result=1;

    [STAThread]
    static int Main(string[] args) {
        if(args.SequenceEqual(new[]{"--mail"}))return Mail.Read();
        if(args.Length==3&&args[0]=="--key")return Key.Run(args[1],args[2]);
        ApplicationConfiguration.Initialize();
        bool test=args.SequenceEqual(new[]{"--smoke"});
        if(args.Length>0&&!test) return 2;
        string name=@"Local\Planetary-"+WindowsIdentity.GetCurrent().User!.Value+(test?"-test":"");
        using var mutex=new Mutex(true,name,out var first);
        using var show=new EventWaitHandle(false,EventResetMode.AutoReset,name+"-show");
        if(!first){show.Set();return test?1:0;}
        using var updating=new Mutex(false,@"Local\Planetary.Personal.Desktop");
        using var app=new Desktop(test);
        using var timer=new System.Windows.Forms.Timer{Interval=300};
        timer.Tick+=(_,_)=>{if(show.WaitOne(0))app.Restore();app.voice.Expire();};
        timer.Start();
        Application.Run(app);
        return app.result;
    }
    void Restore(){Show();WindowState=FormWindowState.Normal;Activate();}
    Desktop(bool test) {
        smoke=test;
        profile=test?Directory.CreateTempSubdirectory("pt-desktop-").FullName:
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Planetary","Personal Node");
        Text="Planetary";
        Icon=System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        tray.Icon=Icon;
        Width=1150;Height=830;MinimumSize=new Size(490,470);
        Controls.Add(web);
        tray.ContextMenuStrip=new ContextMenuStrip();
        tray.ContextMenuStrip.Items.Add("Open Planetary",null,(_,_)=>Restore());
        tray.ContextMenuStrip.Items.Add("Set up local AI…",null,(_,_)=>{Restore();Models.Show(this,profile);});
        tray.ContextMenuStrip.Items.Add("Outgoing email…",null,(_,_)=>{Restore();Mail.Show(this,profile);});
        tray.ContextMenuStrip.Items.Add("Quit Planetary",null,(_,_)=>{quitting=true;Close();});
        tray.DoubleClick+=(_,_)=>Restore();
        Deactivate+=(_,_)=>voice.Stop();
        FormClosing+=(_,e)=>{
            voice.Stop();
            if(!quitting&&!smoke&&e.CloseReason==CloseReason.UserClosing){e.Cancel=true;Hide();}
        };
        Shown+=async(_,_)=>{
            try {await Start();}
            catch(Exception e){Fail(e.GetType().Name);}
        };
        FormClosed+=(_,_)=>{
            quitting=true;
            tray.Dispose();
            web.Dispose();
            if(node!=null){
                try {node.StandardInput.Close();if(!node.WaitForExit(6000))node.Kill(true);}catch(InvalidOperationException){}
                node.Dispose();
            }
            if(smoke)try{Directory.Delete(profile,true);}catch(IOException){}
            if(!smoke)result=0;
        };
    }
    void Fail(string stage) {
        if(quitting)return;
        quitting=true;
        if(smoke)Console.Error.WriteLine("Desktop smoke failed at "+stage);
        else MessageBox.Show("Planetary couldn’t open its private workspace. Check WebView2 and close any other Planetary session. Your files have been left in place.","Planetary");
        Close();
    }
    async Task Start() {
        var root=Path.Combine(AppContext.BaseDirectory,"local");
        var info=new ProcessStartInfo(Path.Combine(root,"node.exe")){
            WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true,
            RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true
        };
        info.Environment.Clear();
        foreach(var key in new[]{"SystemRoot","LOCALAPPDATA","APPDATA","USERPROFILE","TEMP","TMP","ProgramFiles","ProgramData","COMSPEC","WINDIR","ProgramFiles(x86)","CommonProgramFiles","SystemDrive","USERNAME","USERDOMAIN","HOMEDRIVE","HOMEPATH","PATHEXT"})
            info.Environment[key]=Environment.GetEnvironmentVariable(key);
        if(!smoke)foreach(var key in new[]{"PLANETARY_PERSONAL_SERVER","RESONANCE_CHECKOUT","RESONANCE_DEPENDENCIES"})
            if(Environment.GetEnvironmentVariable(key) is string s)info.Environment[key]=s;
        info.Environment["PSModulePath"]=Path.Combine(Environment.SystemDirectory,"WindowsPowerShell","v1.0","Modules");
        info.Environment["PATH"]=Environment.SystemDirectory;
        info.Environment["PLANETARY_HOME"]=profile;
        info.ArgumentList.Add("--experimental-transform-types");
        info.ArgumentList.Add("packaging/windows/start.mjs");
        info.ArgumentList.Add("--desktop");
        if(smoke) info.ArgumentList.Add("--disposable");
        node=Process.Start(info)!;
        node.ErrorDataReceived+=(_,args)=>{
            // Only fixed diagnostic identifiers, even in a disposable profile.
            if(smoke&&args.Data is string line){
                var match=Regex.Match(line,@"\b(ERR_[A-Z_]+|E[A-Z]{3,15}|[A-Za-z]+Error|[a-z-]+\.ts:\d+|[a-z-]+\.mjs:\d+)\b");
                if(match.Success)Console.Error.WriteLine("Node diagnostic "+match.Value);
            }
        };
        node.BeginErrorReadLine();
        node.EnableRaisingEvents=true;
        node.Exited+=(_,_)=>{if(!quitting&&IsHandleCreated)BeginInvoke(()=>Fail("service"));};
        var entry=await node.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(45));
        if(entry==null){node.WaitForExit(2000);throw new EndOfStreamException();}
        if(!Regex.IsMatch(entry,@"\Ahttp://127\.0\.0\.1:[0-9]{1,5}/objectives#[a-f0-9]{64}\z"))throw new InvalidDataException();
        var url=new Uri(entry);
        owner=url;
        var origin=url.GetLeftPart(UriPartial.Authority);
        page=origin+"/objectives";
        var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(profile,"Browser"));
        var options=env.CreateCoreWebView2ControllerOptions();
        options.IsInPrivateModeEnabled=true;
        await web.EnsureCoreWebView2Async(env,options);
        var core=web.CoreWebView2;
        core.Settings.AreDevToolsEnabled=false;
        core.Settings.AreBrowserAcceleratorKeysEnabled=false;
        core.Settings.AreHostObjectsAllowed=false;
        core.Settings.IsPasswordAutosaveEnabled=false;
        core.Settings.IsGeneralAutofillEnabled=false;
        core.Settings.AreDefaultContextMenusEnabled=false;
        core.Settings.IsStatusBarEnabled=false;
        core.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
        core.NewWindowRequested+=(_,e)=>{e.Handled=true;if(e.IsUserInitiated)External(e.Uri);};
        core.NavigationStarting+=(_,e)=>{
            voice.Stop();
            if(e.Uri!=entry&&e.Uri!=page){e.Cancel=true;if(e.IsUserInitiated)External(e.Uri);}
        };
        core.FrameNavigationStarting+=(_,e)=>e.Cancel=true;
        core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
        core.WebResourceRequested+=(_,e)=>{
            if(!e.Request.Uri.StartsWith(origin+"/",StringComparison.Ordinal)&&!e.Request.Uri.StartsWith("blob:"+origin+"/",StringComparison.Ordinal)&&!e.Request.Uri.StartsWith("data:",StringComparison.Ordinal))
                e.Response=env.CreateWebResourceResponse(null,403,"Blocked","");
        };
        core.DownloadStarting+=(_,e)=>{
            if(web.CoreWebView2.Source!=page||!e.DownloadOperation.Uri.StartsWith("blob:"+origin+"/",StringComparison.Ordinal)){e.Cancel=true;return;}
            var deferral=e.GetDeferral();
            BeginInvoke(()=>{
              try{
                using var save=new SaveFileDialog {FileName=Bridge.Download(e.ResultFilePath),Filter="Planetary files|*.planetary;*.json;*.txt;*.md;*.csv"};
                if(save.ShowDialog(this)!=DialogResult.OK){e.Cancel=true;return;}
                e.ResultFilePath=save.FileName;e.Handled=true;
              }finally{deferral.Complete();}
            });
        };
        core.WebMessageReceived+=Receive;
        await core.AddScriptToExecuteOnDocumentCreatedAsync(Bridge.Script.Replace("ORIGIN",origin));
        core.Navigate(entry);
        tray.Visible=!smoke;
        if(smoke){
            Turn.Check();
            var guest="http://127.0.0.1:"+(url.Port==32456?32457:32456)+"/#"+new string('a',64);
            if(!Bridge.Guest(guest,url)||Bridge.Guest(guest+"0",url)||Bridge.Guest(origin+"/#"+new string('a',64),url)||
                Bridge.Guest(guest.Split('#')[0]+url.Fragment,url)||Bridge.Download("bad.exe")=="bad.exe")
                throw new InvalidOperationException();
            await Bridge.Check();
            if(!Bridge.Allowed("https://auth.openai.com/api/accounts/authorize?redirect_uri=http%3A%2F%2F127.0.0.1%3A3210%2Fauth%2Fcallback")||
                !Bridge.Source("https://github.com/Planetary-e/planetary/pull/130")||
                Bridge.Source("https://github.com/Planetary-e/planetary/pull/130?x=1"))throw new InvalidOperationException();
            string sealedMail=Mail.Seal("fictional","test");
            if(System.Text.Encoding.UTF8.GetString(Mail.Open(sealedMail))!="test")throw new InvalidOperationException();
            try{Mail.Open(sealedMail.Replace("fictional","changed"));throw new InvalidOperationException();}
            catch(System.Security.Cryptography.CryptographicException){}
            if(Bridge.Allowed("https://example.org/")||Bridge.Allowed("https://auth.openai.com/api/accounts/authorize?redirect_uri=https://example.org"))throw new InvalidOperationException();
            for(int i=0;i<180;i++){
                await Task.Delay(200);
                if(await core.ExecuteScriptAsync("!!(document.querySelector('.compose textarea') && window.webkit?.messageHandlers?.planetaryVoice)")=="true"){
                    var ready=await core.ExecuteScriptAsync("window.webkit.messageHandlers.planetaryVoice.postMessage({id:crypto.randomUUID(),op:'poll'}).then(x=>window.ptIdle=x.state==='idle');true");
                    if(ready!="true")throw new InvalidOperationException();
                    for(int j=0;j<30;j++){
                        await Task.Delay(150);
                        if(await core.ExecuteScriptAsync("window.ptIdle")=="true"){result=0;Close();return;}
                    }
                    break;
                }
            }
            throw new TimeoutException();
        }
    }
    async void External(string address){
        if(smoke||quitting||owner==null||web.CoreWebView2.Source!=page)return;
        try{
            if(Bridge.Guest(address,owner)){
                // Verify the exact grant with the owner node. No owner secret
                // is ever sent to the guest URL, a proxy or a redirect.
                using var http=new HttpClient(new HttpClientHandler{UseProxy=false,UseCookies=false,AllowAutoRedirect=false}){
                    Timeout=TimeSpan.FromSeconds(3)
                };
                using var request=new HttpRequestMessage(HttpMethod.Get,new Uri(owner,"/api/guest-link"));
                request.Headers.Add("Authorization","Bearer "+owner.Fragment[1..]);
                request.Headers.Add("X-Planetary-Guest",address);
                using var reply=await http.SendAsync(request,HttpCompletionOption.ResponseHeadersRead);
                if((int)reply.StatusCode!=204||quitting||node?.HasExited!=false||web.CoreWebView2.Source!=page)return;
            }else if(!Bridge.Allowed(address)&&!Bridge.Source(address))return;
            Process.Start(new ProcessStartInfo(address){UseShellExecute=true});
        }catch(Exception){return;}
    }
    async void Receive(object? sender,CoreWebView2WebMessageReceivedEventArgs e) {
        if(e.Source!=page||web.CoreWebView2.Source!=page||pending>=8)return;
        pending++;
        Guid id=default;
        object? answer=null;
        try{
            using var json=JsonDocument.Parse(e.WebMessageAsJson);
            var msg=json.RootElement;
            id=msg.GetProperty("id").GetGuid();
            var value=msg.GetProperty("value");
            switch(msg.GetProperty("name").GetString()){
                case "Voice":
                    if(!smoke&&ActiveForm!=this)break;
                    answer=voice.Handle(value,smoke);
                    break;
                case "SignIn": External(value.GetString()!);answer=true;break;
                case "Contributor":
                    string file=Path.Combine(profile,"workspace","contributor.html");
                    if(!smoke&&value.GetString()=="reveal"&&File.Exists(file))
                        Process.Start(new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"explorer.exe")){ArgumentList={"/select,",file}});
                    answer=true;break;
                case "OCR":case "PDF":
                    if(pending==1)answer=await Bridge.Read(value.GetString()!,msg.GetProperty("name").GetString()=="PDF");
                    break;
            }
        }catch(Exception){answer=null;}
        finally{pending--;}
        if(!quitting&&!IsDisposed&&web.CoreWebView2.Source==page)
            web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new{id,value=answer,error=answer==null}));
    }
}
