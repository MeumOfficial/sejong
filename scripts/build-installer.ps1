param([Parameter(Mandatory)][string]$Folder, [Parameter(Mandatory)][string]$Version)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$folder = (Resolve-Path -LiteralPath $Folder).Path
$exe = Get-Item -LiteralPath "$folder/Sejong.exe"
if ($Version -notmatch '^[1-9]\d*\.\d+\.0$' -or $exe.VersionInfo.ProductVersion -ne "v$Version") {
    throw 'Expected a matching stable Sejong.exe'
}
$hash = (Get-FileHash $exe.FullName).Hash
if ((Get-Content "$folder/SHA256SUMS.txt" -Raw).Trim() -ne "$hash  Sejong.exe") {
    throw 'Sejong.exe checksum mismatch'
}
$tools = "$PSScriptRoot/../dist/wix-tools"
if (!(Test-Path "$tools/wix.exe")) {
    dotnet tool install wix --version 5.0.2 --tool-path $tools
}
$msi = "$folder/SejongSetup.msi"
& "$tools/wix.exe" build "$PSScriptRoot/Sejong.wxs" -arch x64 -d "Version=$Version" -d "Editor=$($exe.FullName)" -d "Icon=$PSScriptRoot/../sejong.ico" -o $msi
$check = "$folder/check-$([guid]::NewGuid())"
& "$tools/wix.exe" msi decompile $msi -x $check -o "$check.wxs"
$payload = @(Get-ChildItem $check -Recurse -File | Where-Object Name -eq 'EditorExe')
if ($payload.Count -ne 1 -or (Get-FileHash $payload[0].FullName).Hash -ne $hash) {
    throw 'Installer payload mismatch'
}
"$((Get-FileHash $msi).Hash.ToLowerInvariant())  SejongSetup.msi" |
    Set-Content "$folder/SejongSetup.msi.sha256" -Encoding ascii
