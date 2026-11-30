param([Parameter(Mandatory=$true)][string]$SourcePath)
$ErrorActionPreference = 'Stop'
if (Get-Process -Name 'DeepSeek Harness' -ErrorAction SilentlyContinue) { throw 'Close DSH before installing Sina.' }
$sourceRoot = (Resolve-Path -LiteralPath $SourcePath).Path
$python = Join-Path $sourceRoot '.venv/Scripts/python.exe'
foreach ($required in @($python, (Join-Path $sourceRoot 'py-src/data_formulator/dist/index.html'))) {
  if (-not (Test-Path -LiteralPath $required)) { throw "Sina build is missing: $required" }
}
$profileRoot = [IO.Path]::GetFullPath((Join-Path $env:USERPROFILE '.dsh/profiles/desktop'))
$manifestPath = Join-Path $profileRoot 'package.json'
$profile = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
$packageName = '@local/dsh-sina'
$targets = @((Join-Path $profileRoot 'plugins/sina'), (Join-Path $profileRoot 'node_modules/@local/dsh-sina'))
foreach ($target in $targets) {
  if (-not [IO.Path]::GetFullPath($target).StartsWith($profileRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Target escapes the DSH desktop profile.' }
}
$backup = Join-Path $PSScriptRoot ('desktop-backup-' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff'))
New-Item -ItemType Directory -Path $backup | Out-Null
Copy-Item -LiteralPath $manifestPath -Destination (Join-Path $backup 'profile-package.json')
$dataDir = Join-Path $profileRoot 'plugin-data/sina'
$patch = "- insert:`n    - id: sina`n      name: '@local/dsh-sina'`n      config:`n        python: " + (ConvertTo-Json $python -Compress) + "`n        dataDir: " + (ConvertTo-Json $dataDir -Compress) + "`n"
$files = @('index.js', 'client.js', 'runtime.mjs', 'rpc-contract.mjs', 'typert.host.js', 'package.json', 'README.md', 'VALIDATION.md', 'UPSTREAM-LICENSE.txt', 'cordis.patch.yml')
$written = @()
try {
  foreach ($target in $targets) {
    New-Item -ItemType Directory -Path $target -Force | Out-Null
    foreach ($file in $files) {
      $destination = Join-Path $target $file
      $saved = Join-Path $backup ([IO.Path]::GetRelativePath($profileRoot, $destination))
      if (Test-Path -LiteralPath $destination) {
        New-Item -ItemType Directory -Path (Split-Path $saved) -Force | Out-Null
        Copy-Item -LiteralPath $destination -Destination $saved
      }
      $written += @{ Destination=$destination; Saved=$saved }
      if ($file -eq 'cordis.patch.yml') { [IO.File]::WriteAllText($destination, $patch, [Text.UTF8Encoding]::new($false)) }
      else {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination $destination -Force
        if ((Get-FileHash -LiteralPath $destination).Hash -ne (Get-FileHash -LiteralPath (Join-Path $PSScriptRoot $file)).Hash) { throw "Copy verification failed: $file" }
      }
    }
  }
  $profile.dependencies | Add-Member -MemberType NoteProperty -Name $packageName -Value 'file:./plugins/sina' -Force
  if ($packageName -notin $profile.dsh.profile.bundles) { $profile.dsh.profile.bundles = @($profile.dsh.profile.bundles) + $packageName }
  $temporary = Join-Path $profileRoot 'package.json.sina.tmp'
  [IO.File]::WriteAllText($temporary, ($profile | ConvertTo-Json -Depth 40) + "`n", [Text.UTF8Encoding]::new($false))
  Move-Item -LiteralPath $temporary -Destination $manifestPath -Force
  Write-Output "Installed Sina in desktop profile. Backup: $backup"
} catch {
  foreach ($item in $written) {
    if (Test-Path -LiteralPath $item.Saved) { Copy-Item -LiteralPath $item.Saved -Destination $item.Destination -Force }
    else { Remove-Item -LiteralPath $item.Destination -ErrorAction SilentlyContinue }
  }
  Copy-Item -LiteralPath (Join-Path $backup 'profile-package.json') -Destination $manifestPath -Force
  throw
}
