using TesseractEngine=Tesseract.TesseractEngine;
using Pix=Tesseract.Pix;
using UglyToad.PdfPig;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;
using System.Text;
using System.Text.RegularExpressions;

internal static class Bridge {
    // Match the narrow native channel used by the shared conversation UI.
    // No arbitrary method dispatch, files, shell commands or network operations.
    internal const string Script = """
      (() => {
        if (window !== window.top || location.origin !== 'ORIGIN') return;
        const pending = new Map(), handlers = {};
        chrome.webview.addEventListener('message', ({data}) => {
          const cb = pending.get(data.id);
          if (!cb) return;
          pending.delete(data.id);
          data.error ? cb.reject(new Error('Unavailable')) : cb.resolve(data.value);
        });
        for (const name of ['Voice','OCR','PDF','SignIn','Contributor']) {
          handlers['planetary'+name] = Object.freeze({postMessage(value) {
            if (pending.size >= 8) return Promise.reject(new Error('Busy'));
            const id = crypto.randomUUID();
            return new Promise((resolve,reject) => {
              pending.set(id,{resolve,reject});
              chrome.webview.postMessage({id,name,value});
            });
          }});
        }
        Object.defineProperty(window,'webkit',{value:Object.freeze({messageHandlers:Object.freeze(handlers)})});
      })()
      """;

    internal static bool Allowed(string link) {
        if (link=="https://chatgpt.com/settings/usage") return true;
        const string prefix="https://auth.openai.com/api/accounts/authorize?";
        if (!link.StartsWith(prefix,StringComparison.Ordinal) || link.Length>8192 ||
            link.Contains('#') || link.Any(char.IsControl)) return false;
        var redirects=link[prefix.Length..].Split('&').Select(q=>q.Split('=',2))
            .Where(p=>Uri.UnescapeDataString(p[0])=="redirect_uri").ToArray();
        return redirects.Length==1 && redirects[0].Length==2 &&
            Regex.IsMatch(Uri.UnescapeDataString(redirects[0][1]),@"\Ahttp://127\.0\.0\.1:[0-9]{1,5}/auth/callback\z");
    }
    static string OCR(byte[] bytes) {
        // Only the fresh JPEG rendered by the local attachment picker.
        if(bytes.Length<3||bytes[0]!=255||bytes[1]!=216||bytes[2]!=255)throw new InvalidDataException();
        using var input=new MemoryStream(bytes);
        using var frame=System.Drawing.Image.FromStream(input);
        if((long)frame.Width*frame.Height>16000000)throw new InvalidDataException();
        using var image=Pix.LoadFromMemory(bytes);
        using var engine=new TesseractEngine(Path.Combine(AppContext.BaseDirectory,"tessdata"),"eng+spa",Tesseract.EngineMode.LstmOnly);
        using var page=engine.Process(image);
        return page.GetText();
    }
    internal static bool Guest(string link,Uri owner){
        if(!Regex.IsMatch(link,@"\Ahttp://127\.0\.0\.1:[0-9]{1,5}/#[a-f0-9]{64}\z")||
            !Uri.TryCreate(link,UriKind.Absolute,out var guest))return false;
        return guest.Port>=1024&&guest.Port!=owner.Port&&guest.Fragment!=owner.Fragment;
    }
    internal static string Download(string path){
        string name=Path.GetFileName(path);
        if(Regex.IsMatch(name,@"\Aplanetary-[0-9T.Z-]{10,32}\.planetary\z")||
            name is "follow-up-method.json" or "planetary-tool.html" or "planetary-app.json" or "planetary-skill.json" or "test-request.eml")
            return name;
        return name.EndsWith(".txt",StringComparison.Ordinal)?"planetary-objective.txt":"backup.planetary";
    }
    internal static bool Source(string link)=>Regex.IsMatch(link,
        @"\Ahttps://github\.com/Planetary-e/planetary/(pull/[1-9][0-9]{0,15}|commit/[0-9a-f]{40})\z");
    internal static async Task Check(){
        if(Directory.Exists(Path.Combine(AppContext.BaseDirectory,"tessdata"))){
            using var card=new Bitmap(700,150);
            using var fontSample=new Font("Arial",42);
            using(var g=Graphics.FromImage(card)){
                g.Clear(Color.White);
                g.DrawString("Fictional 482",fontSample,Brushes.Black,20,20);
            }
            using var file=new MemoryStream();
            card.Save(file,System.Drawing.Imaging.ImageFormat.Jpeg);
            if(!(await Read(Convert.ToBase64String(file.ToArray()),false)).Contains("482"))throw new InvalidDataException();
        }
        using var sample=new UglyToad.PdfPig.Writer.PdfDocumentBuilder();
        var font=sample.AddStandard14Font(UglyToad.PdfPig.Fonts.Standard14Fonts.Standard14Font.Helvetica);
        var page=sample.AddPage(300,300);
        page.AddText("Fictional exhibition",12,new UglyToad.PdfPig.Core.PdfPoint(25,160),font);
        var text=await Read(Convert.ToBase64String(sample.Build()),true);
        if(!text.Contains("[Page 1]")||!text.Contains("Fictional exhibition"))throw new InvalidDataException();
    }
    static string Extract(byte[] bytes){
        if(!bytes.AsSpan().StartsWith("%PDF-"u8))throw new InvalidDataException();
        using var doc=PdfDocument.Open(bytes);
        if(doc.NumberOfPages is <1 or >80||doc.IsEncrypted)throw new InvalidDataException();
        var result=new StringBuilder();
        foreach(var page in doc.GetPages()){
            if(page.Letters.Count>=100000)throw new InvalidDataException();
            var text=ContentOrderTextExtractor.GetText(page);
            if(!string.IsNullOrWhiteSpace(text))result.AppendLine($"[Page {page.Number}]").AppendLine(text);
            if(result.Length>262144)throw new InvalidDataException();
        }
        if(result.Length==0||Encoding.UTF8.GetByteCount(result.ToString())>262144)throw new InvalidDataException();
        return result.ToString();
    }
    internal static async Task<string> Read(string encoded,bool pdf) {
        if (encoded.Length>5600000) throw new InvalidDataException();
        byte[] bytes=Convert.FromBase64String(encoded);
        if(bytes.Length>4194304)throw new InvalidDataException();
        if(pdf)return await Task.Run(()=>Extract(bytes));
        var result=await Task.Run(()=>OCR(bytes));
        if(string.IsNullOrWhiteSpace(result)||Encoding.UTF8.GetByteCount(result)>262144)throw new InvalidDataException();
        return result;
    }
}
