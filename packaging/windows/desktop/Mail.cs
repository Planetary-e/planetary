using System.Text;
using System.Text.Json;
using System.Security.Cryptography;
using System.Text.RegularExpressions;

// Only the desktop settings dialog can configure mail. Bind the protected
// password to the entire relay configuration, including the recipient list.
internal static class Mail {
    const string file="outreach.windows.json";
    static readonly byte[] purpose=Encoding.UTF8.GetBytes("Planetary-v1-smtp");
    static byte[] Entropy(string settings)=>SHA256.HashData(purpose.Concat(Encoding.UTF8.GetBytes(settings)).ToArray());
    internal static string Seal(string settings,string password){
        var secret=ProtectedData.Protect(Encoding.UTF8.GetBytes(password),Entropy(settings),DataProtectionScope.CurrentUser);
        return JsonSerializer.Serialize(new{settings,secret});
    }
    internal static byte[] Open(string envelope){
        using var json=JsonDocument.Parse(envelope);
        var data=json.RootElement;
        return ProtectedData.Unprotect(data.GetProperty("secret").GetBytesFromBase64(),
            Entropy(data.GetProperty("settings").GetString()!),DataProtectionScope.CurrentUser);
    }
    internal static int Read(){
        if(!Console.IsInputRedirected||!Console.IsOutputRedirected)return 2;
        try{
            using var input=Console.OpenStandardInput();
            byte[] data=new byte[32769];
            int length=input.ReadAtLeast(data,data.Length,throwOnEndOfStream:false);
            if(length>32768)return 1;
            var bytes=Open(Encoding.UTF8.GetString(data,0,length));
            using var output=Console.OpenStandardOutput();
            output.Write(bytes);
            return 0;
        }catch(Exception){return 1;}
    }
    internal static void Show(Form parent,string root){
        string path=Path.Combine(root,file);
        using var form=new Form{Text="Planetary · Outgoing email",ClientSize=new Size(500,415),StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false};
        form.Controls.Add(new Label{Text="Use your own SMTP relay with TLS on port 465. Saving replaces any previous relay. Each message still needs project approval.",Left=18,Top=15,Width=460,Height=55});
        TextBox Field(string label,int top,bool secret=false){
            var field=new TextBox{Top=top+22,Left=18,Width=460,UseSystemPasswordChar=secret,MaxLength=secret?1024:4096};
            form.Controls.Add(new Label{Text=label,Top=top,Left=18,Width=460});
            form.Controls.Add(field);
            return field;
        }
        var relay=Field("SMTP host",70);
        var login=Field("Username",125);
        var password=Field("App password",180,true);
        var sender=Field("From address",235);
        var contacts=Field("Allowed recipients, separated by commas",290);
        var save=new Button{Text="Save",Width=100,Height=34,Top=360,Left=378};
        var remove=new Button{Text="Disconnect email",Width=175,Height=34,Top=360,Left=18,Enabled=File.Exists(path)};
        remove.Click+=(_,_)=>{
            if(MessageBox.Show(form,"Remove this relay and its saved password?","Planetary",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
            try{File.Delete(path);form.Close();}catch(Exception){MessageBox.Show(form,"Couldn’t remove email settings.");}
        };
        save.Click+=(_,_)=>{
            var host=relay.Text.Trim().ToLowerInvariant();
            var user=login.Text.Trim();
            var from=sender.Text.Trim();
            var recipients=contacts.Text.Split(',',StringSplitOptions.TrimEntries);
            if(!Regex.IsMatch(host,@"\A(?:[a-z0-9-]+\.)+[a-z]{2,63}\z")||host.Length>253||
               user.Length is 0 or >254||user.StartsWith('-')||password.Text.Length==0||
               recipients.Length>64||!recipients.Append(from).All(a=>a.Length<=254&&Regex.IsMatch(a,
               @"\A[a-zA-Z0-9_+-]+(?:\.[a-zA-Z0-9_+-]+)*@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,63}\z"))){
                MessageBox.Show(form,"Check the relay, credentials and email addresses.");return;
            }
            try{
                var settings=JsonSerializer.Serialize(new{host,user,from,recipients});
                if(settings.Length>16000)throw new InvalidDataException();
                string temp=path+"."+Guid.NewGuid();
                File.WriteAllText(temp,Seal(settings,password.Text));
                File.Move(temp,path,true);
                form.Close();
            }catch(Exception){MessageBox.Show(form,"Couldn’t save email settings.");}
        };
        form.Controls.AddRange(new Control[]{save,remove});
        form.ShowDialog(parent);
    }
}
