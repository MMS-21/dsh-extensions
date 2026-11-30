param([Parameter(Mandatory=$true)][string]$SourcePath)
$ErrorActionPreference = 'Stop'
$resolvedSource = (Resolve-Path -LiteralPath $SourcePath).Path
function Check-Exit { if ($LASTEXITCODE -ne 0) { throw "Preparation command failed ($LASTEXITCODE)." } }
Push-Location -LiteralPath $resolvedSource
try {
  node (Join-Path $PSScriptRoot 'brand-upstream.mjs') $resolvedSource
  Check-Exit
  uv sync --frozen --no-dev
  Check-Exit
  npx --yes yarn@1.22.22 install --frozen-lockfile --ignore-scripts
  Check-Exit
  npm run build
  Check-Exit
  Write-Host 'Sina frontend built and Python environment prepared. No DSH profile changed.'
} finally { Pop-Location }
