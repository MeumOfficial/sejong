param([string]$Version="0.0.0", [string]$Sdk="$PSScriptRoot\vendor\wv")
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (!(Test-Path -LiteralPath "$Sdk\lib\net462\Microsoft.Web.WebView2.Core.dll")) {
  $sdkVersion="1.0.4443.33"
  $zip="$PSScriptRoot\WebView2.zip"
  Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$sdkVersion/microsoft.web.webview2.$sdkVersion.nupkg" -OutFile $zip
  if ((Get-FileHash $zip).Hash -ne "A570CB0767DB31C525040C4F889AA32CEDBD71FF92D5FC2E0E98B85F9530D44B") {throw 'Unexpected WebView2 SDK package'}
  Expand-Archive -LiteralPath $zip -DestinationPath $Sdk
}
node build.mjs $Version
if ($LASTEXITCODE -ne 0){throw "HTML build failed"}
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$lib="$Sdk\lib\net462\Microsoft.Web.WebView2"
$exe="dist\세종.exe"
& $csc /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 "/out:$exe" /win32icon:sejong.ico /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Net.Http.dll "/reference:$lib.Core.dll" "/reference:$lib.WinForms.dll" "/resource:$lib.Core.dll,Microsoft.Web.WebView2.Core" "/resource:$lib.WinForms.dll,Microsoft.Web.WebView2.WinForms" "/resource:$Sdk\build\native\x64\WebView2Loader.dll,Loader" "/resource:dist\세종.html,App" Desktop.cs Update.cs dist\Version.cs
if ($LASTEXITCODE -ne 0){throw "Windows build failed"}
Copy-Item -LiteralPath $exe -Destination 'dist/Sejong.exe' -Force
Get-Item -LiteralPath $exe | Select-Object Name,Length
