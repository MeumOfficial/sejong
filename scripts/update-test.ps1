# Exercise replacement on disposable copies only. No GitHub requests or user documents.
$ErrorActionPreference='Stop'
$folder=Join-Path ([IO.Path]::GetTempPath()) ("sejong-update-"+[guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $folder | Out-Null
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$source=Join-Path $PSScriptRoot '..\Update.cs'
Push-Location -LiteralPath $folder
try {
@'
using System;
using System.IO;
using System.Reflection;
using System.Security.Cryptography;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
#if NEXT
[assembly:AssemblyVersion("1.10.0.0")]
#elif DEV
[assembly:AssemblyVersion("1.9.1.0")]
#else
[assembly:AssemblyVersion("1.9.0.0")]
#endif
// Resolve the HTTP transport to a fixture only when compiling this test.
class HttpClientHandler:System.Net.Http.HttpClientHandler {
    public static int Requests;
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token){
        Requests++;
        var response=new HttpResponseMessage(HttpStatusCode.OK);
        const string root="https://github.com/MeumOfficial/sejong/releases/";
        switch(request.RequestUri.AbsoluteUri){
            case root+"latest/download/version.txt":
                response.StatusCode=HttpStatusCode.Found;
                response.Headers.Location=new Uri(root+"download/v1.10.0/version.txt");
                break;
            case root+"download/v1.10.0/version.txt":
                response.Content=new StringContent("1.10.0");break;
            case root+"download/v1.10.0/SHA256SUMS.txt":
                response.Content=new StringContent(File.ReadAllText("SHA256SUMS.txt"));break;
            case root+"download/v1.10.0/Sejong.exe":
                response.Content=new ByteArrayContent(File.ReadAllBytes("next.exe"));break;
            default: throw new Exception("Unexpected GET target");
        }
        return Task.FromResult(response);
    }
}
class Fixture {
    static void Require(bool ok){if(!ok)throw new Exception("Update assertion failed");}
    static int Main(string[] args){
        try{
            var current=Assembly.GetExecutingAssembly().GetName().Version;
            if(args.Length==2 && args[0]=="--updated"){
                Require(current==new Version("1.10.0.0"));
                AppUpdate.Cleanup(Guid.ParseExact(args[1],"N")).GetAwaiter().GetResult();
                File.WriteAllText("restarted.txt",current.ToString());
                return 0;
            }
            var update=AppUpdate.Check().GetAwaiter().GetResult();
            if(current.Build==1){
                Require(update==null && HttpClientHandler.Requests==0);
                return 0;
            }
            Require(AppUpdate.Supported() && HttpClientHandler.Requests==2);
            foreach(var text in new[]{"1.9.0","1.8.0","1.10.1","0.0.0","2.0.0-rc","2.0.0/","v2.0.0","65535.0.0",""})
                Require(AppUpdate.Parse(text,current)==null);
            foreach(var text in new[]{"0.0.0.0","1.9.3.0","1.9.0.1"}){
                Require(!AppUpdate.Stable(new Version(text)));
                Require(AppUpdate.Parse("2.0.0",new Version(text))==null);
            }
            Require(AppUpdate.Parse("2.0.0",current).Tag=="v2.0.0");
            Require(update.Tag=="v1.10.0");
            var data=File.ReadAllBytes("next.exe");
            string sums;
            using(var sha=SHA256.Create())sums=BitConverter.ToString(sha.ComputeHash(data)).Replace("-","").ToLowerInvariant()+"  Sejong.exe\r\n";
            File.WriteAllText("SHA256SUMS.txt",sums);
            try{AppUpdate.Verify(new byte[2],sums);return 2;}catch(InvalidDataException){}
            try{update.Install(File.ReadAllBytes("local.exe"));return 3;}catch(InvalidDataException){}
            Require(Directory.GetFiles(".","*.tmp").Length==0);
            update.Install(update.Download().GetAwaiter().GetResult());
            return 0;
        }catch(Exception e){Console.Error.WriteLine(e);return 1;}
    }
}
'@ | Set-Content -LiteralPath fixture.cs -Encoding ascii
    & $csc /nologo /reference:System.Net.Http.dll /out:local.exe $source fixture.cs
    if ($LASTEXITCODE) { throw "Fixture compilation failed" }
    & $csc /nologo /reference:System.Net.Http.dll /out:next.exe /define:NEXT $source fixture.cs
    if ($LASTEXITCODE) { throw "Update compilation failed" }
    & $csc /nologo /reference:System.Net.Http.dll /out:dev.exe /define:DEV $source fixture.cs
    if ($LASTEXITCODE) { throw "Dev compilation failed" }
    & .\dev.exe
    if ($LASTEXITCODE) { throw "Dev build contacted the update service" }
    & .\local.exe
    if ($LASTEXITCODE) { throw "Fixture failed with exit code $LASTEXITCODE" }
    for ($n=0; $n -lt 100 -and !(Test-Path -LiteralPath restarted.txt); $n++) { Start-Sleep -Milliseconds 100 }
    if ((Get-Content -LiteralPath restarted.txt -Raw) -ne '1.10.0.0' -or
        (Get-FileHash local.exe).Hash -ne (Get-FileHash next.exe).Hash -or
        (Get-ChildItem -File -Include '*.tmp','*.bak' -Path '.\*')) { throw "Restart or cleanup failed" }
    Write-Host "UPDATE PASS - stable versions, checksum, running EXE replacement, restart, cleanup"
} finally {
    Pop-Location
    foreach ($name in 'fixture.cs','local.exe','next.exe','dev.exe','SHA256SUMS.txt','restarted.txt') {
        $file=Join-Path $folder $name
        if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
    }
    if (!(Get-ChildItem -LiteralPath $folder -Force)) { Remove-Item -LiteralPath $folder }
}
