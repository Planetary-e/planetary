using System.Security.Cryptography;
using System.Text;

// Match the per-user DPAPI format used by the source launcher. The bundled
// workspace never needs a shell or a PowerShell module to unlock a project.
internal static class Key {
    internal static int Run(string op,string purpose){
        if(!Console.IsInputRedirected||!Console.IsOutputRedirected||
           purpose is not ("workspace" or "chat")||op is not ("Protect" or "Unprotect"))return 2;
        try{
            byte[] entropy=Encoding.UTF8.GetBytes("Planetary-v1-"+purpose);
            using var input=Console.OpenStandardInput();
            byte[] buf=new byte[32769];
            int length=input.ReadAtLeast(buf,buf.Length,throwOnEndOfStream:false);
            if(length<1||length>=buf.Length||op=="Protect"&&length!=32)return 1;
            var bytes=buf[..length];
            var output=op=="Protect"?ProtectedData.Protect(bytes,entropy,DataProtectionScope.CurrentUser):
                ProtectedData.Unprotect(bytes,entropy,DataProtectionScope.CurrentUser);
            if(op=="Unprotect"&&output.Length!=32)return 1;
            using var pipe=Console.OpenStandardOutput();
            pipe.Write(output);
            return 0;
        }catch(Exception){return 1;}
    }
}
