param([switch]$DryRun)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location "$PSScriptRoot/.."
$pending = node scripts/plan.mjs | ConvertFrom-Json -NoEnumerate
$latest = ($pending | Where-Object { !$_.dev } | Select-Object -Last 1).version
$tags = @{}
foreach ($line in (git for-each-ref '--format=%(refname:short) %(objectname)' refs/tags)) {
    $name, $oid = $line.Split(' ')
    $tags[$name] = $oid
}
$published = @()
if (!$DryRun) {
    $published = @(gh api --paginate "repos/$env:GH_REPO/releases?per_page=100" --jq '.[] | select(.draft == false) | .tag_name')
}
$token = $env:GH_TOKEN
$env:GH_TOKEN = $null
$errors = @()
$root = Get-Location
foreach ($item in $pending) {
    $v = $item.version
    $tag = "v$v"
    $sha = $item.sha
    if ($tags.ContainsKey($tag) -and $tags[$tag] -ne $sha) {
        throw "Tag conflict for $tag. Never rewrite published history."
    }
    if ($published -contains $tag) {continue}
    Write-Host "Building $tag ($sha)"
    $folder = Join-Path ([IO.Path]::GetTempPath()) ("sj-" + [guid]::NewGuid().ToString('N'))
    try {
        git worktree add --detach $folder $sha
        Set-Location $folder
        npm.cmd ci --no-audit --no-fund
        & ./build-windows.ps1 -Version $v
        $binary = Get-Item dist/Sejong.exe
        if ($binary.VersionInfo.ProductVersion -ne $tag) { throw 'Incorrect EXE version' }
        node test.mjs
        if (Test-Path -LiteralPath 'update-test.mjs') { node update-test.mjs }
        if (Test-Path -LiteralPath 'scripts/update-test.ps1') { & ./scripts/update-test.ps1 }
        if (Test-Path -LiteralPath 'theme-test.mjs') { node theme-test.mjs }
        $digest = (Get-FileHash $binary.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
        "$digest  Sejong.exe" | Set-Content dist/SHA256SUMS.txt -Encoding ascii
        if (!$item.dev) {
            $v | Set-Content dist/version.txt -Encoding ascii -NoNewline
            & "$PSScriptRoot/build-installer.ps1" -Folder dist -Version $v
        }
        if ($DryRun) { Write-Host "$tag verified $digest"; continue }
        $channel = if ($item.dev) { '개발판' } else { '정식판' }
        $argsList = @('release','create',$tag,'dist/Sejong.exe','dist/SHA256SUMS.txt',
          '--target',$sha,'--title',"세종 $tag · $channel",
          '--notes',"Windows 10/11 x64용 $channel · Sejong.exe를 내려받아 실행하세요. Microsoft Edge WebView2 런타임이 필요합니다.`n`n[이 버전의 변경 사항](https://github.com/$env:GH_REPO/commit/$sha) · [사용 방법](https://github.com/$env:GH_REPO/blob/$sha/README.md)")
        if ($item.dev) { $argsList += @('--prerelease','--latest=false') }
        else {
            $argsList += @('dist/version.txt','dist/SejongSetup.msi','dist/SejongSetup.msi.sha256')
            $argsList[$argsList.IndexOf('--notes')+1] = "Windows 10/11 x64용 설치 파일은 SejongSetup.msi입니다. 설치 후 시작 메뉴에서 세종을 실행하세요. 설치 없이 사용하려면 Sejong.exe를 선택하세요. Microsoft Edge WebView2 런타임이 필요합니다.`n`n[변경 사항](https://github.com/$env:GH_REPO/commit/$sha) · [사용 방법](https://github.com/$env:GH_REPO/blob/$sha/README.md)"
            $argsList += $(if ($v -eq $latest) { '--latest' } else { '--latest=false' })
        }
        $env:GH_TOKEN = $token
        gh @argsList
    } catch {
        $errors += $tag
        Write-Warning "$tag failed. $_"
    } finally {
        $env:GH_TOKEN = $null
        Set-Location $root
        if (Test-Path -LiteralPath "$folder/.git") {git worktree remove --force $folder}
    }
}
if ($errors.Count) { throw "Failed releases: $errors" }
