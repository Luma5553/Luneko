$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$repo = $env:LUMA_REPO
if ($repo -notmatch '^[a-zA-Z0-9_-][a-zA-Z0-9._-]*/[a-zA-Z0-9_-][a-zA-Z0-9._-]*$') { throw 'Invalid repository' }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$cache = Join-Path $env:LOCALAPPDATA 'LumaPlayer\Updates'
[void][IO.Directory]::CreateDirectory($cache)
if (!$env:LUMA_DIGEST) {
  $api = 'https://api.github.com/repos/' + $repo + '/releases/latest'
  $release = Invoke-RestMethod -Uri $api -Headers @{'User-Agent'='Luma-Windows';'Accept'='application/vnd.github+json'} -TimeoutSec 20 -MaximumRedirection 0
  if ($release.draft -or $release.prerelease -or $release.tag_name -cnotmatch '^v?([0-9]+\.[0-9]+\.[0-9]+)$') { throw 'Invalid version' }
  $version = [version]$Matches[1]
  if ($version -le [version]$env:LUMA_VERSION) { Write-Output 'current';return }
  $asset = @($release.assets | Where-Object { $_.name -ceq 'Luma-Windows-x64.zip' })
  if ($asset.Count -ne 1 -or $asset[0].size -gt 67108864 -or $asset[0].digest -notmatch '^sha256:([a-f0-9]{64})$') { throw 'Missing release digest' }
  $sha = $Matches[1]
  $uri = 'https://github.com/'+$repo+'/releases/download/'+$release.tag_name+'/Luma-Windows-x64.zip'
  if ($asset[0].browser_download_url -cne $uri) { throw 'Unexpected asset URL' }
  $archive = Join-Path $cache ($sha+'.zip')
  if (![IO.File]::Exists($archive) -or (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $sha) {
    Invoke-WebRequest -UseBasicParsing -Uri $uri -OutFile $archive -TimeoutSec 90 -MaximumRedirection 5
  }
  if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $sha) { throw 'Invalid download' }
  Write-Output ('ready:'+$version.ToString()+':'+$sha)
  return
}
$sha = $env:LUMA_DIGEST
if ($sha -notmatch '^[a-f0-9]{64}$') { throw 'Invalid digest' }
$archive = Join-Path $cache ($sha+'.zip')
# Install only the exact previously downloaded release, with the same WebView runtime.
Add-Type -AssemblyName System.IO.Compression,System.IO.Compression.FileSystem
$stream = [IO.File]::OpenRead($archive)
try {
  if ((Get-FileHash -InputStream $stream -Algorithm SHA256).Hash -ne $sha) { throw 'Modified file' }
  $stream.Position = 0
  $zip = [IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Read)
  $exe = [IO.Path]::GetFullPath($env:LUMA_EXE)
  $dir = [IO.Path]::GetDirectoryName($exe)
  $entries = @($zip.Entries | Where-Object { $_.FullName -cmatch '^Luma(?:-[0-9.]+)?[\\/]Luma\.exe$' })
  $loaders = @($zip.Entries | Where-Object { $_.FullName -cmatch '^Luma(?:-[0-9.]+)?[\\/]WebView2Loader\.dll$' })
  if ($entries.Count -ne 1 -or $loaders.Count -ne 1 -or $entries[0].Length -gt 134217728 -or $loaders[0].Length -gt 4194304) { throw 'Unexpected package' }
  $loader = $loaders[0].Open()
  try {
    if ((Get-FileHash -InputStream $loader -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath (Join-Path $dir 'WebView2Loader.dll') -Algorithm SHA256).Hash) { throw 'Runtime upgrade required' }
  } finally { $loader.Dispose() }
  $staged = Join-Path $dir ([IO.Path]::GetRandomFileName())
  [IO.Compression.ZipFileExtensions]::ExtractToFile($entries[0],$staged,$false)
  $previous = Join-Path $dir ('Luma-'+$env:LUMA_VERSION+'-'+[guid]::NewGuid().ToString('N')+'.bak')
  [IO.File]::Move($exe,$previous)
  try { [IO.File]::Move($staged,$exe) } catch { [IO.File]::Move($previous,$exe);throw }
  try {
    Start-Process -FilePath $exe -WorkingDirectory $dir -ArgumentList '--update-restart' -ErrorAction Stop
  } catch {
    [IO.File]::Move($exe,$staged)
    [IO.File]::Move($previous,$exe)
    throw
  }
  Write-Output 'installed'
} finally {
  if ($zip) { $zip.Dispose() }
  $stream.Dispose()
}

