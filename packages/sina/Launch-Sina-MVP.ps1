param([switch]$Open)
$ErrorActionPreference = 'Stop'
$sinaRoot = 'D:\DSH\sina-evidence\mvp'
$electron = 'D:\DSH\DeepSeek Harness.exe'
$oldNodeMode = $env:ELECTRON_RUN_AS_NODE
try {
  Push-Location $PSScriptRoot
  node build-native-client.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Native client build failed.' }
  $env:ELECTRON_RUN_AS_NODE = '1'
  & $electron (Join-Path $PSScriptRoot 'validate-native-preset.mjs') $sinaRoot --prepare-mvp 2>&1 | Where-Object { $_ -notmatch 'dsh web:' }
  if ($LASTEXITCODE -ne 0) { throw 'Isolated native profile validation failed.' }
  Remove-Item -LiteralPath (Join-Path $sinaRoot 'stop.flag') -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath (Join-Path $sinaRoot 'entry.json') -ErrorAction SilentlyContinue
  Start-Process -FilePath $electron -ArgumentList @(('"' + (Join-Path $PSScriptRoot 'validate-desktop.mjs') + '"'),('"' + $sinaRoot + '"')) -WindowStyle Hidden -RedirectStandardOutput (Join-Path $sinaRoot 'launcher-out.log') -RedirectStandardError (Join-Path $sinaRoot 'launcher-error.log')
  $deadline = [DateTime]::UtcNow.AddSeconds(25)
  while (-not (Test-Path -LiteralPath (Join-Path $sinaRoot 'entry.json'))) {
    if ([DateTime]::UtcNow -gt $deadline) { throw 'MVP host did not become ready. Check launcher-error.log.' }
    Start-Sleep -Milliseconds 200
  }
  $entry = Get-Content -LiteralPath (Join-Path $sinaRoot 'entry.json') -Raw | ConvertFrom-Json
  [IO.File]::WriteAllText((Join-Path $sinaRoot 'Open-Sina.url'), "[InternetShortcut]`r`nURL=$($entry.url)`r`n")
  Write-Host 'Sina is ready. Open D:\DSH\sina-evidence\mvp\Open-Sina.url and choose Sina beneath the branding.'
  Write-Host 'This profile is isolated. Configure or sign in to a model through the normal DSH settings to test AI analysis.'
  if ($Open) { Start-Process $entry.url }
} finally { Pop-Location; $env:ELECTRON_RUN_AS_NODE = $oldNodeMode }
