<#
 Pokemon Chuyen Sinh - one-time rescue for Fast Start installs stuck on build 4000000.
 Pokémon Chuyển Sinh - công cụ cứu hộ dùng một lần cho bản Fast Start kẹt ở build 4000000.

 Why / Vì sao: some Windows builds silently refuse to start the old in-game installer
 ("Windows installer did not start"). This script runs the same signed-package installer in the
 foreground. It only accepts the official 4.1.0 package (pinned SHA-256 below), never deletes the
 old version folder and never touches your save (saves live in %APPDATA%\PKMSVV-LAN-Beta).
#>
param([string]$Root,[string]$Zip)
$ErrorActionPreference='Stop'
$Build=4001000;$Commit='0077354d5228afccbf98b174c542a8e83f980250'
$Sha='9a5544e7a4214b1cf393b76b9c2ac557a350239a295f5d15e68e4145ac758866';$Bytes=255280220
$Url='https://github.com/votrivalley/PKMSVV/releases/download/pkmsvv-beta-4001000-0077354d5228/PKMSVV-LAN-4.1.0-Windows-x64-Fast-Start-Update.zip'
function Fail([string]$code,[string]$en,[string]$vi){Write-Host ''; Write-Host "[$code] $en" -ForegroundColor Red; Write-Host "[$code] $vi" -ForegroundColor Red; exit 1}
function Hash([string]$f){$s=[IO.File]::OpenRead($f);$a=[Security.Cryptography.SHA256]::Create();try{([BitConverter]::ToString($a.ComputeHash($s))).Replace('-','').ToLowerInvariant()}finally{$s.Dispose();$a.Dispose()}}
try{
 if(!$Root){
  foreach($candidate in @($PSScriptRoot,(Join-Path $PSScriptRoot 'GameData'),(Split-Path -Parent $PSScriptRoot),(Join-Path (Split-Path -Parent $PSScriptRoot) 'GameData'))){
   if($candidate -and (Test-Path -LiteralPath (Join-Path $candidate 'PKMSVV-FAST.txt'))){$Root=$candidate;break}
  }
 }
 if(!$Root){Fail 'RESCUE-01' 'Put this folder inside (or beside) the GameData folder, or pass -Root "<path to GameData>".' 'Đặt thư mục này trong (hoặc cạnh) thư mục GameData, hoặc chạy với -Root "<đường dẫn GameData>".'}
 $Root=[IO.Path]::GetFullPath($Root)
 if([IO.File]::ReadAllText((Join-Path $Root 'PKMSVV-FAST.txt')).Trim() -cne 'PKMSVV-FAST-1'){Fail 'RESCUE-02' 'This is not a Fast Start folder.' 'Đây không phải thư mục Fast Start.'}
 $oldName=[IO.File]::ReadAllText((Join-Path $Root 'current.txt')).Trim()
 if($oldName -cnotmatch '^app-([1-9][0-9]*)(-[a-f0-9]{32})?$'){Fail 'RESCUE-03' 'Unexpected version pointer.' 'Con trỏ phiên bản không hợp lệ.'}
 $oldBuild=[long]$Matches[1]
 if($oldBuild -ge $Build){Write-Host "Already on build $oldBuild. Nothing to do. / Đã ở build $oldBuild, không cần cập nhật."; exit 0}
 $meta=[IO.File]::ReadAllText((Join-Path (Join-Path $Root $oldName) 'PKMSVV-FAST-APP.json'))|ConvertFrom-Json
 $running=Get-Process -Name PKMSVV -ErrorAction SilentlyContinue|Where-Object{$_.Path -and $_.Path.StartsWith($Root,[StringComparison]::OrdinalIgnoreCase)}
 if($running){Fail 'RESCUE-04' 'Close the game first (all PKMSVV windows), then run this again.' 'Hãy đóng game (mọi cửa sổ PKMSVV) rồi chạy lại.'}
 if(!$Zip){$Zip=Join-Path $env:APPDATA 'PKMSVV-LAN-Beta\updates-fast\4001000-9a5544e7a4214b1c.zip'}
 if(!(Test-Path -LiteralPath $Zip)){
  Write-Host "Downloading the official 4.1.0 update ($([math]::Round($Bytes/1MB)) MB)... / Đang tải bản 4.1.0 chính thức..."
  $Zip=Join-Path ([IO.Path]::GetTempPath()) 'PKMSVV-4.1.0-Fast-Start-Update.zip'
  [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $Zip
 }
 Write-Host 'Verifying SHA-256... / Đang kiểm tra SHA-256...'
 if((Get-Item -LiteralPath $Zip).Length -ne $Bytes -or (Hash $Zip) -cne $Sha){Fail 'RESCUE-05' 'The update file does not match the official 4.1.0 package. Delete it and retry.' 'Tệp cập nhật không khớp bản 4.1.0 chính thức. Hãy xóa và thử lại.'}
 $installer=Join-Path $PSScriptRoot 'fast-update.ps1'
 if(!(Test-Path -LiteralPath $installer)){Fail 'RESCUE-06' 'fast-update.ps1 is missing next to this script.' 'Thiếu fast-update.ps1 cạnh script này.'}
 $cfg=Join-Path ([IO.Path]::GetTempPath()) ('pkmsvv-rescue-'+[Guid]::NewGuid().ToString('N')+'.json')
 # pid 2147483000: no running game to wait for (checked above).
 @{root=$Root;oldName=$oldName;oldBuild=$oldBuild;oldCommit=$meta.commit;candidate=[IO.Path]::GetFullPath($Zip);sha256=$Sha;bytes=$Bytes;build=$Build;commit=$Commit;pid=2147483000;launch=$true}|ConvertTo-Json -Compress|ForEach-Object{[IO.File]::WriteAllText($cfg,$_,(New-Object Text.UTF8Encoding($false)))}
 Write-Host 'Installing (about 1-3 minutes)... / Đang cài (khoảng 1-3 phút)...'
 & (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $installer -Config $cfg
 $ok=$false;try{$ok=[bool]((Get-Content -LiteralPath ($cfg+'.result') -Raw|ConvertFrom-Json).ok)}catch{}
 if(!$ok){
  $why='';try{$r=Get-Content -LiteralPath ($cfg+'.result') -Raw|ConvertFrom-Json;$why="$($r.code) $($r.error)"}catch{}
  Fail 'RESCUE-07' "Installation failed ($why). Your old version and save were not changed." "Cài đặt thất bại ($why). Bản cũ và save không bị thay đổi."
 }
 Write-Host 'Done - the game is starting on 4.1.0. / Xong - game đang khởi động bản 4.1.0.' -ForegroundColor Green
}catch{Fail 'RESCUE-99' $_.Exception.Message $_.Exception.Message}
