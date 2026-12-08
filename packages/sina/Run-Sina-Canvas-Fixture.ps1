[CmdletBinding()]
param(
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$package = $PSScriptRoot
$evidenceRoot = 'D:\DSH\sina-evidence\thread-canvas-fixture-20261130'
$electron = 'D:\DSH\DeepSeek Harness.exe'
$entry = Join-Path $evidenceRoot 'entry.json'
$stop = Join-Path $evidenceRoot 'stop.flag'

if (!(Test-Path -LiteralPath $electron)) { throw 'The packaged DSH desktop executable was not found.' }
New-Item -ItemType Directory -Path $evidenceRoot -Force | Out-Null

$oldElectronNode = $env:ELECTRON_RUN_AS_NODE
$oldDoNotTrack = $env:DO_NOT_TRACK
$env:ELECTRON_RUN_AS_NODE = '1'
$env:DO_NOT_TRACK = '1'
$hostProcess = $null

try {
    $prepareOut = Join-Path $evidenceRoot 'prepare.stdout.log'
    $prepareErr = Join-Path $evidenceRoot 'prepare.stderr.log'
    $prepare = Start-Process -FilePath $electron `
        -ArgumentList @((Join-Path $package 'validate-integration.mjs'), $evidenceRoot, '--canvas-fixture', '--inspect') `
        -WorkingDirectory $package -WindowStyle Hidden -Wait -PassThru `
        -RedirectStandardOutput $prepareOut -RedirectStandardError $prepareErr
    if ($prepare.ExitCode -ne 0) { throw "Fixture preparation failed. See $prepareErr" }

    Remove-Item -LiteralPath $entry, $stop -Force -ErrorAction SilentlyContinue
    $hostOut = Join-Path $evidenceRoot 'fixture-host.stdout.log'
    $hostErr = Join-Path $evidenceRoot 'fixture-host.stderr.log'
    $hostProcess = Start-Process -FilePath $electron `
        -ArgumentList @((Join-Path $package 'validate-desktop.mjs'), $evidenceRoot) `
        -WorkingDirectory $package -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput $hostOut -RedirectStandardError $hostErr

    $deadline = (Get-Date).AddSeconds(45)
    while (!(Test-Path -LiteralPath $entry) -and (Get-Date) -lt $deadline) {
        if ($hostProcess.HasExited) { break }
        Start-Sleep -Milliseconds 250
    }
    if (!(Test-Path -LiteralPath $entry)) { throw "The isolated fixture host did not become ready. See $hostErr" }

    $endpoint = Get-Content -LiteralPath $entry -Raw | ConvertFrom-Json
    $uri = [Uri]$endpoint.url
    if ($uri.Host -ne '127.0.0.1') { throw 'The fixture host must bind to 127.0.0.1 only.' }

    $tcp = [System.Net.Sockets.TcpClient]::new()
    try {
        $connect = $tcp.BeginConnect('127.0.0.1', $uri.Port, $null, $null)
        if (!$connect.AsyncWaitHandle.WaitOne([TimeSpan]::FromSeconds(5))) { throw 'The loopback listener did not accept connections.' }
        $tcp.EndConnect($connect)
    } finally {
        $tcp.Dispose()
    }

    Write-Host "Synthetic Sina canvas fixture is ready at $($uri.GetLeftPart([System.UriPartial]::Authority))."
    Write-Host 'Data is deterministic and synthetic; the fixture does not access personal DSH sessions or logs.'
    Write-Host 'Keep this PowerShell window open while testing. Press Ctrl+C here to stop the isolated host.'
    if (!$NoBrowser) { Start-Process -FilePath $endpoint.url }

    while (!(Test-Path -LiteralPath $stop)) {
        if ($hostProcess.HasExited) { throw "The isolated host exited unexpectedly. See $hostErr" }
        Start-Sleep -Seconds 1
    }
} finally {
    New-Item -ItemType File -Path $stop -Force | Out-Null
    if ($hostProcess) { Wait-Process -Id $hostProcess.Id -Timeout 12 -ErrorAction SilentlyContinue }
    $env:ELECTRON_RUN_AS_NODE = $oldElectronNode
    $env:DO_NOT_TRACK = $oldDoNotTrack
}
