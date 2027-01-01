using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

// Only the standalone Windows build talks to GitHub. The WebView cannot specify a URL or path.
sealed class AppUpdate {
    const string Releases="https://github.com/MeumOfficial/sejong/releases/";
    const string Latest=Releases+"latest/download/version.txt";
    const int MaxSize=32*1024*1024;
    readonly Version target;
    public string Tag {get{return "v"+target.ToString(3);}}
    AppUpdate(Version version){target=version;}
    static readonly Version Current=Assembly.GetExecutingAssembly().GetName().Version;
    static readonly string Exe=Assembly.GetExecutingAssembly().Location;

    [DllImport("kernel32.dll",ExactSpelling=true)]
    static extern int GetCurrentPackageFullName(ref uint length,IntPtr name);
    internal static bool Stable(Version v){
        return v.Major>0 && v.Build==0 && v.Revision==0;
    }
    public static bool Supported(){
        uint length=0;
        const int NoPackage=15700;
        return Stable(Current) && GetCurrentPackageFullName(ref length,IntPtr.Zero)==NoPackage;
    }
    internal static AppUpdate Parse(string text,Version current){
        // Only main produces X.Y.0 releases. Compare integers, including 1.10 vs 1.9.
        text=text.Trim();
        if(!Regex.IsMatch(text,@"\A[1-9][0-9]{0,4}\.(0|[1-9][0-9]{0,4})\.0\z"))return null;
        var v=new Version(text+".0");
        if(!Stable(current) || v<=current || v.Major>65534 || v.Minor>65534)return null;
        return new AppUpdate(v);
    }
    static async Task<byte[]> Fetch(string url,int limit,int seconds){
        ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
        using(var timeout=new CancellationTokenSource(TimeSpan.FromSeconds(seconds)))
        using(var client=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false})){
            client.MaxResponseContentBufferSize=limit;
            client.DefaultRequestHeaders.UserAgent.ParseAdd("Sejong-Updater");
            var uri=new Uri(url);
            for(int i=0;i<4;i++){
                using(var response=await client.GetAsync(uri,timeout.Token).ConfigureAwait(false)){
                    if(response.StatusCode==HttpStatusCode.OK)
                        return await response.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
                    var location=response.Headers.Location;
                    if((int)response.StatusCode/100!=3 || location==null)break;
                    uri=new Uri(uri,location);
                    if(uri.Scheme!="https" || !uri.IsDefaultPort || uri.UserInfo!="" ||
                       (!uri.AbsoluteUri.StartsWith(Releases+"download/",StringComparison.OrdinalIgnoreCase) &&
                        uri.Host!="release-assets.githubusercontent.com" && uri.Host!="objects.githubusercontent.com"))break;
                }
            }
            throw new IOException("GitHub release unavailable");
        }
    }
    public static async Task<AppUpdate> Check(){
        if(!Supported())return null;
        return Parse(Encoding.ASCII.GetString(await Fetch(Latest,65536,10).ConfigureAwait(false)),Current);
    }
    public async Task<byte[]> Download(){
        // Pin both requests to the version the user accepted, even during a new release.
        string root=Releases+"download/"+Tag+"/";
        string sums=Encoding.ASCII.GetString(await Fetch(root+"SHA256SUMS.txt",65536,10).ConfigureAwait(false));
        var data=await Fetch(root+"Sejong.exe",MaxSize,60).ConfigureAwait(false);
        Verify(data,sums);
        return data;
    }
    internal static void Verify(byte[] data,string sums){
        string hash;
        using(var sha=SHA256.Create())hash=BitConverter.ToString(sha.ComputeHash(data)).Replace("-","").ToLowerInvariant();
        if(sums.Trim()!=hash+"  Sejong.exe")throw new InvalidDataException();
    }
    static string Backup(Guid id){return Exe+"."+id.ToString("N")+".bak";}
    public static async Task Cleanup(Guid id){
        // The old image may remain locked for a moment after the new editor starts.
        for(int i=0;i<10;i++){
            await Task.Delay(500);
            try{File.Delete(Backup(id));return;}
            catch(IOException){}catch(UnauthorizedAccessException){}
        }
    }
    public void Install(byte[] data){
        var id=Guid.NewGuid();
        string backup=Backup(id),stage=backup+".tmp";
        using(var output=new FileStream(stage,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
            try{output.Write(data,0,data.Length);output.Flush(true);}
            catch{output.Close();File.Delete(stage);throw;}
        }
        try{
            if(AssemblyName.GetAssemblyName(stage).Version!=target)throw new InvalidDataException();
            if(AssemblyName.GetAssemblyName(Exe).Version!=Current)throw new IOException("Version changed");
            File.Replace(stage,Exe,backup);
            try{
                // Replace needs exclusive access. Lock the result and compare it to the verified download before launch.
                using(var input=File.OpenRead(Exe)){
                    if(input.Length!=data.Length || !System.Linq.Enumerable.SequenceEqual(data,File.ReadAllBytes(Exe)))
                        throw new InvalidDataException();
                    using(var child=Process.Start(new ProcessStartInfo(Exe,"--updated "+id.ToString("N")){
                        UseShellExecute=false,WorkingDirectory=Path.GetDirectoryName(Exe)
                    })){
                        if(child==null)throw new IOException("Restart failed");
                    }
                }
            }catch{
                File.Replace(backup,Exe,null);
                throw;
            }
        }finally{if(File.Exists(stage))File.Delete(stage);}
    }
}
