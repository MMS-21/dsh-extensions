$ErrorActionPreference = 'Stop'
$profileRoot = [IO.Path]::GetFullPath((Join-Path $env:USERPROFILE '.dsh/profiles/desktop'))
$targets = @((Join-Path $profileRoot 'plugins/sina'), (Join-Path $profileRoot 'node_modules/@local/dsh-sina'))
$files = @('index.js', 'client.js', 'package.json', 'rpc-contract.mjs', 'typert.host.js', 'README.md', 'VALIDATION.md')
$backup = Join-Path $PSScriptRoot ('desktop-backup-codec-' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff'))
New-Item -ItemType Directory -Path $backup | Out-Null
$written = @()
try {
  foreach ($target in $targets) {
    if (-not [IO.Path]::GetFullPath($target).StartsWith($profileRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath (Join-Path $target 'package.json'))) { throw 'Expected installed Sina package was not found.' }
    foreach ($file in $files) {
      $destination = Join-Path $target $file
      $saved = Join-Path $backup ([IO.Path]::GetRelativePath($profileRoot, $destination))
      if (Test-Path -LiteralPath $destination) {
        New-Item -ItemType Directory -Path (Split-Path $saved) -Force | Out-Null
        Copy-Item -LiteralPath $destination -Destination $saved
      }
      $written += @{ Destination=$destination; Saved=$saved }
      $temporary = $destination + '.sina-' + [guid]::NewGuid().ToString('N') + '.tmp'
      try {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination $temporary
        if (Test-Path -LiteralPath $destination) { [IO.File]::Replace($temporary, $destination, [NullString]::Value) }
        else { Move-Item -LiteralPath $temporary -Destination $destination }
      } finally { if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary } }
      if ((Get-FileHash -LiteralPath $destination).Hash -ne (Get-FileHash -LiteralPath (Join-Path $PSScriptRoot $file)).Hash) { throw "Verification failed: $destination" }
    }
  }
  Write-Output "Sina codec fix installed in both copies. Restart DSH to load the new host reflection export. Backup: $backup"
} catch {
  foreach ($item in $written) {
    if (Test-Path -LiteralPath $item.Saved) { Copy-Item -LiteralPath $item.Saved -Destination $item.Destination -Force }
    else { Remove-Item -LiteralPath $item.Destination -ErrorAction SilentlyContinue }
  }
  throw
}
