param(
 [switch]$Preview,
 [switch]$LocalInstaller,
 [string]$IdentityName,
 [string]$Publisher,
 [string]$PublisherDisplayName,
 [string]$PackageDisplayName='세종',
 [string]$Version='1.0.0.0',
 [string]$MakeAppxPath
)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
if($LocalInstaller -and !$Preview){throw 'Local installation is only for -Preview.'}
if($Preview){
 if($IdentityName -or $Publisher -or $PublisherDisplayName){throw 'Do not mix preview and Store identities.'}
 $IdentityName='NEWEASTART.Sejong.LocalPreview'
 $Publisher='CN=Sejong Local Preview'
 $PublisherDisplayName='NEWEASTART Co. (Local Preview)'
}elseif(!$IdentityName -or !$Publisher -or !$PublisherDisplayName){
 throw 'Copy exact app identity fields from Partner Center or use -Preview for unsigned local testing.'
}
if($Version -notmatch '^\d+\.\d+\.\d+\.0$'){throw 'MSIX version needs four components, revision 0.'}
$components=$Version.Split('.') | ForEach-Object {[int]$_}
if($components[0] -eq 0 -or ($components | Where-Object {$_ -gt 65535})){throw 'Invalid version.'}
if(!$MakeAppxPath){
 $command=Get-Command makeappx.exe -ErrorAction SilentlyContinue
 if($command){$MakeAppxPath=$command.Source}
 else{
  $sdk=Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Windows Kits\10\bin'
  if(Test-Path -LiteralPath $sdk){
   $MakeAppxPath=Get-ChildItem -LiteralPath $sdk -Directory | Sort-Object Name -Descending | ForEach-Object{
    $candidate=Join-Path $_.FullName 'x64\makeappx.exe'
    if(Test-Path -LiteralPath $candidate){$candidate}
   } | Select-Object -First 1
  }
 }
}
if(!$MakeAppxPath -or !(Test-Path -LiteralPath $MakeAppxPath)){throw 'Windows SDK MakeAppx.exe not found. Install official Windows SDK or provide -MakeAppxPath.'}
$binary=Join-Path $root 'dist\Sejong.exe'
if(!(Test-Path -LiteralPath $binary)){throw 'Build Windows app first.'}
$exeVersion=(Get-Item -LiteralPath $binary).VersionInfo
if($exeVersion.CompanyName -ne 'NEWEASTART Co.' -or $exeVersion.ProductName -ne '세종'){throw 'Build renamed app before packaging.'}
if(!$Preview -and $exeVersion.FileVersion -ne $Version){throw 'Build release with matching version before creating Store submission.'}
$output=Join-Path $root ('dist\store-'+$(if($Preview){'preview'}else{'submission'})+'-'+[Guid]::NewGuid().ToString('N'))
$stage=Join-Path $output 'package'
$assets=Join-Path $stage 'Assets'
New-Item -ItemType Directory -Path $assets -Force | Out-Null
Copy-Item -LiteralPath $binary -Destination (Join-Path $stage 'Sejong.exe')
Copy-Item -LiteralPath (Join-Path $root 'LICENSE') -Destination (Join-Path $stage 'LICENSE.txt')
Copy-Item -LiteralPath (Join-Path $root 'NOTICE.txt') -Destination (Join-Path $stage 'NOTICE.txt')
Add-Type -AssemblyName System.Drawing
$icon=New-Object System.Drawing.Icon((Join-Path $root 'sejong.ico'),256,256)
$source=$icon.ToBitmap()
function Save-Logo([int]$Size,[string]$Path){
 $bitmap=New-Object System.Drawing.Bitmap($Size,$Size,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
 $g=[System.Drawing.Graphics]::FromImage($bitmap)
 try{
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode=[System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.DrawImage($source,0,0,$Size,$Size)
  $bitmap.Save($Path,[System.Drawing.Imaging.ImageFormat]::Png)
 }finally{$g.Dispose();$bitmap.Dispose()}
}
try{
 Save-Logo 44 (Join-Path $assets 'Square44x44Logo.png')
 Save-Logo 150 (Join-Path $assets 'Square150x150Logo.png')
 Save-Logo 50 (Join-Path $assets 'StoreLogo.png')
 Save-Logo 300 (Join-Path $output 'StoreListingLogo300.png')
}finally{$source.Dispose();$icon.Dispose()}
$identityXml=[Security.SecurityElement]::Escape($IdentityName)
$publisherXml=[Security.SecurityElement]::Escape($Publisher)
$displayXml=[Security.SecurityElement]::Escape($PublisherDisplayName)
$nameXml=[Security.SecurityElement]::Escape($PackageDisplayName)
$manifest=@"
<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
 xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
 xmlns:uap3="http://schemas.microsoft.com/appx/manifest/uap/windows10/3"
 xmlns:uap10="http://schemas.microsoft.com/appx/manifest/uap/windows10/10"
 xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
 IgnorableNamespaces="uap uap3 uap10 rescap">
 <Identity Name="$identityXml" Publisher="$publisherXml" Version="$Version" ProcessorArchitecture="x64"/>
 <Properties>
  <DisplayName>$nameXml</DisplayName><PublisherDisplayName>$displayXml</PublisherDisplayName>
  <Description>오프라인 HWPX 문서 편집기</Description><Logo>Assets\StoreLogo.png</Logo>
 </Properties>
 <Resources><Resource Language="ko-kr"/></Resources>
 <Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.19041.0"/></Dependencies>
 <Applications>
  <Application Id="Sejong" Executable="Sejong.exe" uap10:RuntimeBehavior="packagedClassicApp" uap10:TrustLevel="mediumIL">
   <uap:VisualElements DisplayName="$nameXml" Description="오프라인 HWPX 문서 편집기" BackgroundColor="transparent"
    Square150x150Logo="Assets\Square150x150Logo.png" Square44x44Logo="Assets\Square44x44Logo.png"/>
   <Extensions>
    <uap:Extension Category="windows.fileTypeAssociation">
     <uap3:FileTypeAssociation Name="sejonghwpx" Parameters="&quot;%1&quot;">
      <uap:DisplayName>한글 표준 문서</uap:DisplayName>
      <uap:SupportedFileTypes><uap:FileType>.hwpx</uap:FileType></uap:SupportedFileTypes>
     </uap3:FileTypeAssociation>
    </uap:Extension>
   </Extensions>
  </Application>
 </Applications>
 <Capabilities><rescap:Capability Name="runFullTrust"/></Capabilities>
</Package>
"@
[IO.File]::WriteAllText((Join-Path $stage 'AppxManifest.xml'),$manifest,[Text.UTF8Encoding]::new($false))
$package=Join-Path $output $(if($Preview){'Sejong-LOCAL-PREVIEW-NOT-FOR-STORE.msix'}else{'Sejong-Store.msix'})
& $MakeAppxPath pack /d $stage /p $package
if($LASTEXITCODE -ne 0){throw 'MakeAppx pack/validation failed.'}
$unpacked=Join-Path $output 'unpacked-verification'
& $MakeAppxPath unpack /p $package /d $unpacked
if($LASTEXITCODE -ne 0){throw 'MakeAppx unpack verification failed.'}
if((Get-FileHash -LiteralPath (Join-Path $unpacked 'Sejong.exe')).Hash -ne (Get-FileHash -LiteralPath $binary).Hash){throw 'Package binary hash mismatch.'}
[xml]$verified=Get-Content -LiteralPath (Join-Path $unpacked 'AppxManifest.xml') -Raw -Encoding UTF8
if($verified.Package.Identity.Name -ne $IdentityName -or $verified.Package.Identity.Publisher -ne $Publisher -or $verified.Package.Identity.Version -ne $Version){throw 'Identity mismatch.'}
$app=$verified.Package.Applications.Application
$extension=$app.Extensions.Extension
$association=$extension.FileTypeAssociation
if($app.Executable -cne 'Sejong.exe' -or $extension.Category -cne 'windows.fileTypeAssociation' -or
   $association.Parameters -cne '"%1"' -or @($association.SupportedFileTypes.FileType).Count -ne 1 -or
   $association.SupportedFileTypes.FileType -cne '.hwpx'){throw 'Expected only .hwpx with a quoted document path.'}
Get-FileHash -LiteralPath $package -Algorithm SHA256 | Select-Object Hash,Path | Format-List
if($LocalInstaller){
 $fx=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
 $kits=Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Windows Kits\10\UnionMetadata'
 $metadata=Get-ChildItem "$kits\10.*\Windows.winmd" | Sort-Object FullName -Descending | Select-Object -First 1
 if(!$metadata){throw 'Windows SDK Windows.winmd missing.'}
 $files=Get-ChildItem -LiteralPath $stage -File -Recurse
 $resources=$files | ForEach-Object {"/resource:$($_.FullName),$($_.Name)"}
 $setup=Join-Path $output 'Sejong-Local-Install.exe'
 & "$fx\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /win32icon:sejong.ico "/out:$setup" /reference:System.Windows.Forms.dll /reference:System.Runtime.dll /reference:System.Runtime.WindowsRuntime.dll /reference:System.Runtime.InteropServices.WindowsRuntime.dll "/reference:$($metadata.FullName)" @resources scripts\LocalPreview.cs
 if($LASTEXITCODE){throw 'Local installer build failed.'}
 $check=Join-Path $output 'installer-verification'
 $run=Start-Process -FilePath $setup -ArgumentList '--check-extraction',('"{0}"' -f $check) -WindowStyle Hidden -PassThru -Wait
 if($run.ExitCode){throw 'Local installer extraction failed.'}
 foreach($file in $files){
  $copy=Join-Path $check $file.FullName.Substring($stage.Length+1)
  if((Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath $copy).Hash){throw "Installer mismatch: $copy"}
 }
 Copy-Item -LiteralPath $setup -Destination 'dist\Sejong-Local-Install.exe' -Force
 Write-Host 'Local preview installer verified: dist\Sejong-Local-Install.exe'
}
if($Preview){Write-Host 'LOCAL PREVIEW ONLY: placeholder identity, unsigned. Never submit or distribute.'}
else{Write-Host 'Unsigned Store candidate built. Verify clean-device installation, WACK, product identity and user confirmation before submission.'}

