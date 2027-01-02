using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;
using Windows.Data.Pdf;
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
    static async Task<string> OCR(IRandomAccessStream input) {
        input.Seek(0);
        var decoder=await BitmapDecoder.CreateAsync(input);
        if ((long)decoder.PixelWidth*decoder.PixelHeight>16000000) throw new InvalidDataException();
        using var bitmap=await decoder.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Premultiplied);
        var engine=OcrEngine.TryCreateFromUserProfileLanguages() ?? throw new InvalidOperationException();
        return (await engine.RecognizeAsync(bitmap)).Text;
    }
    internal static async Task<string> Read(string encoded,bool pdf) {
        if (encoded.Length>5600000) throw new InvalidDataException();
        using var input=new InMemoryRandomAccessStream();
        using (var writer=new DataWriter(input)) {
            writer.WriteBytes(Convert.FromBase64String(encoded));
            await writer.StoreAsync();
            writer.DetachStream();
        }
        input.Seek(0);
        var result=new StringBuilder();
        if (pdf) {
            var doc=await PdfDocument.LoadFromStreamAsync(input);
            if(doc.PageCount>20) throw new InvalidDataException();
            for(uint i=0;i<doc.PageCount;i++) {
                using var page=doc.GetPage(i);
                using var render=new InMemoryRandomAccessStream();
                var size=page.Size;
                var scale=1800/Math.Max(size.Width,size.Height);
                var options=new PdfPageRenderOptions{DestinationWidth=(uint)Math.Clamp(size.Width*scale,1,1800),
                    DestinationHeight=(uint)Math.Clamp(size.Height*scale,1,1800)};
                await page.RenderToStreamAsync(render,options);
                result.AppendLine(await OCR(render));
                if(result.Length>262144) throw new InvalidDataException();
            }
        } else result.Append(await OCR(input));
        if (string.IsNullOrWhiteSpace(result.ToString())||result.Length>262144) throw new InvalidDataException();
        return result.ToString();
    }
}
