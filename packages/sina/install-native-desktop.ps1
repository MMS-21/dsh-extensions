$ErrorActionPreference = 'Stop'
if (Get-Process -Name 'DeepSeek Harness' -ErrorAction SilentlyContinue) { throw 'Close the DSH desktop app before replacement.' }
$profileRoot = [IO.Path]::GetFullPath((Join-Path $env:USERPROFILE '.dsh/profiles/desktop'))
$targets = @((Join-Path $profileRoot 'plugins/sina'), (Join-Path $profileRoot 'node_modules/@local/dsh-sina'))
foreach ($target in $targets) {
  $absolute = [IO.Path]::GetFullPath($target)
  if (-not $absolute.StartsWith($profileRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Target escapes the desktop profile.' }
  $item=Get-Item -LiteralPath $absolute
  if ($item.LinkType) { throw 'Expected a real installed directory, not a link.' }
  if ((Get-Content -LiteralPath (Join-Path $absolute 'package.json') -Raw | ConvertFrom-Json).name -ne '@local/dsh-sina') { throw 'Installed package identity mismatch.' }
}
$backup=Join-Path $PSScriptRoot ('desktop-backup-native-' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff'))
$stage=Join-Path $backup 'candidate'
New-Item -ItemType Directory -Path $stage -Force | Out-Null
Push-Location $PSScriptRoot
try { node build-approved-client.mjs; if($LASTEXITCODE -ne 0){throw 'Approved native client build failed.'} } finally { Pop-Location }
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'native') -Destination (Join-Path $stage 'native') -Recurse
foreach($file in @('MVP.md','README.md','UPSTREAM-LICENSE.txt')) { Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination $stage }
$manifest=@{
  name='@local/dsh-sina';version='0.3.7-native-preview';private=$true;type='module';description='Native Sina analytics with the approved Data Formulator interface'
  exports=@{'.'='./native/approved-host.mjs';'./client'='./native/approved-client.js';'./native'='./native/host.mjs';'./native-agent'='./native/agent.mjs';'./package.json'='./package.json'}
  dsh=@{bundle=@{patch='./cordis.patch.yml'};client=@{platform='web';immediately=$true;inject=@('@deepseek-ai/dsh-client-ui-sidebar','@deepseek-ai/dsh-client-ui-layout','@deepseek-ai/dsh-api-session-controller','@deepseek-ai/dsh-api-workspace-controller','@deepseek-ai/dsh-client-ui-workspace','@deepseek-ai/dsh-client-ui-conversation','@deepseek-ai/dsh-client-ui-theme')}}
}
[IO.File]::WriteAllText((Join-Path $stage 'package.json'),($manifest|ConvertTo-Json -Depth 12))
[IO.File]::WriteAllText((Join-Path $stage 'cordis.patch.yml'),"- insert:`n    - id: sina`n      name: '@local/dsh-sina'`n")
Copy-Item -LiteralPath (Join-Path $profileRoot 'package.json') -Destination (Join-Path $backup 'profile-package.json')
$changed=@()
try {
  for($i=0;$i -lt $targets.Count;$i++) {
    $target=$targets[$i]; $saved=Join-Path $backup ('installed-' + $i)
    Move-Item -LiteralPath $target -Destination $saved
    $changed+=@{Target=$target;Saved=$saved}
    Copy-Item -LiteralPath $stage -Destination $target -Recurse
    foreach($file in Get-ChildItem -LiteralPath $stage -Recurse -File) {
      $relative=$file.FullName.Substring($stage.Length).TrimStart([IO.Path]::DirectorySeparatorChar)
      $destination=Join-Path $target $relative
      if((Get-FileHash -LiteralPath $destination).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) { throw "Installed file verification failed: $destination" }
    }
    if(Test-Path -LiteralPath (Join-Path $target 'runtime.mjs')) {throw 'Legacy runtime remained in the active package.'}
  }
  Write-Output "Installed native Sina in both desktop package locations. Backup: $backup"
  Write-Output 'Existing plugin-data and desktop account/provider settings were not modified.'
} catch {
  foreach($entry in $changed) {
    # Preserve the failed candidate rather than deleting any directory recursively.
    if(Test-Path -LiteralPath $entry.Target) {Move-Item -LiteralPath $entry.Target -Destination ($entry.Saved + '-failed-candidate')}
    Move-Item -LiteralPath $entry.Saved -Destination $entry.Target
  }
  throw
}
