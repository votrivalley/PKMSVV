param([Parameter(Mandatory=$true)][string]$Config)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
function Assert-Plain([string]$p,[bool]$directory) {
 $item=Get-Item -LiteralPath $p -Force -ErrorAction Stop
 if(($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or ($item.PSIsContainer -ne $directory)){throw "Invalid managed path: $p"}
}
function Assert-Root([string]$p) {
 if($p -eq [IO.Path]::GetPathRoot($p)){throw 'Drive root cannot be a Fast Start installation'}
 $here=$p
 while($here){Assert-Plain $here $true;$parent=[IO.Directory]::GetParent($here);if(!$parent){break};$here=$parent.FullName}
 $marker=Join-Path $p 'PKMSVV-FAST.txt'
 Assert-Plain $marker $false
 if([IO.File]::ReadAllText($marker).Trim() -cne 'PKMSVV-FAST-1'){throw 'Wrong Fast Start root'}
}
function Assert-App([string]$dir,[long]$build,[string]$commit) {
 Assert-Plain $dir $true
 foreach($rel in @('PKMSVV.exe','PKMSVV-FAST-APP.json','resources\app.asar','resources\lan-site\game\index.html','resources\lan-site\game\js\app.min.js')){
  $p=Join-Path $dir $rel;Assert-Plain $p $false
  if((Get-Item -LiteralPath $p).Length -le 0){throw "Empty package file: $rel"}
 }
 $m=[IO.File]::ReadAllText((Join-Path $dir 'PKMSVV-FAST-APP.json'))|ConvertFrom-Json
 if($m.format -cne 'PKMSVV-FAST-1' -or [long]$m.build -ne $build -or $m.commit -cne $commit){throw 'Fast Start app identity mismatch'}
}
function Write-Pointer([string]$value) {
 $tmp=Join-Path $root ('pointer-'+[Guid]::NewGuid().ToString('N')+'.tmp')
 try {
  [IO.File]::WriteAllText($tmp,$value+[Environment]::NewLine,[Text.Encoding]::ASCII)
  # The old directory remains untouched; only this small pointer changes atomically.
  $backup=Join-Path $root 'previous.txt'
  if(Test-Path -LiteralPath $backup){Assert-Plain $backup $false}
  [IO.File]::Replace($tmp,$pointer,$backup,$true)
 } finally {if([IO.File]::Exists($tmp)){[IO.File]::Delete($tmp)}}
}
function Check-Part([string]$part){
 if(!$part -or $part -eq '.' -or $part -eq '..' -or $part -match '[. ]$' -or $part.IndexOfAny([IO.Path]::GetInvalidFileNameChars()) -ge 0 -or $part -match '^(CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|COM[1-9\u00B9\u00B2\u00B3]|LPT[1-9\u00B9\u00B2\u00B3])(\.|$)'){throw 'Unsafe ZIP path'}
}
function Write-Result([bool]$ok,[string]$code,[string]$message,[hashtable]$extra) {
 try {
  $payload=@{ok=$ok}
  if($extra){foreach($k in $extra.Keys){$payload[$k]=$extra[$k]}}
  if(!$ok){$payload.code=$code;$payload.error=$message}
  # UTF-8 without BOM: the game reads this file with JSON.parse.
  [IO.File]::WriteAllText($Config+'.result',($payload|ConvertTo-Json -Compress),(New-Object Text.UTF8Encoding($false)))
 } catch {}
}
$c=$null;$root=$null;$pointer=$null;$code='UPD-F01'
$lock=$null;$zip=$null;$stream=$null;$stage=$null;$switched=$false;$launched=$null
try {
 $c=[IO.File]::ReadAllText($Config)|ConvertFrom-Json
 $root=[IO.Path]::GetFullPath([string]$c.root);$pointer=Join-Path $root 'current.txt'
 $code='UPD-F02'  # installation folder checks (links, markers, permissions)
 Assert-Root $root;Assert-Plain $pointer $false
 if($c.oldName -cnotmatch '^app-([1-9][0-9]*)(-[a-f0-9]{32})?$' -or [long]$Matches[1] -ne [long]$c.oldBuild -or [long]$c.build -le [long]$c.oldBuild -or $c.commit -cnotmatch '^[a-f0-9]{40}$' -or $c.oldCommit -cnotmatch '^[a-f0-9]{40}$' -or $c.sha256 -cnotmatch '^[a-f0-9]{64}$' -or [long]$c.bytes -le 0 -or [long]$c.bytes -gt 536870912){throw 'Invalid Fast Start plan'}
 $lockPath=Join-Path $root 'update.lock'
 if(Test-Path -LiteralPath $lockPath){Assert-Plain $lockPath $false}
 $lock=[IO.File]::Open($lockPath,[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
 if([IO.File]::ReadAllText($pointer).Trim() -cne $c.oldName){throw 'Current version changed'}
 Assert-App (Join-Path $root $c.oldName) ([long]$c.oldBuild) $c.oldCommit
 if([int]$c.pid -le 0){throw 'Invalid game process'}
 # The game stays open until this helper owns the installation lock.
 $code='UPD-F03'  # handshake with the running game
 if($c.handshake){
  [IO.File]::WriteAllText($Config+'.ready',[string]$c.handshake)
  $deadline=[DateTime]::UtcNow.AddSeconds(25)
  while(![IO.File]::Exists($Config+'.ack')){
   if([DateTime]::UtcNow -gt $deadline){throw 'Game did not acknowledge installer'}
   Start-Sleep -Milliseconds 100
  }
  if([IO.File]::ReadAllText($Config+'.ack') -cne $c.handshake){throw 'Installer acknowledgement mismatch'}
 }
 $code='UPD-F04'  # game process still running
 try {Wait-Process -Id ([int]$c.pid) -Timeout 60 -ErrorAction SilentlyContinue}catch{}
 if(Get-Process -Id ([int]$c.pid) -ErrorAction SilentlyContinue){throw 'Game still running; update deferred'}
 $code='UPD-F05'  # signed package integrity
 $candidate=[IO.Path]::GetFullPath([string]$c.candidate);Assert-Plain $candidate $false
 $stream=[IO.File]::Open($candidate,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
 if($stream.Length -ne [long]$c.bytes){throw 'Candidate size changed'}
 $alg=[Security.Cryptography.SHA256]::Create()
 try {$digest=([BitConverter]::ToString($alg.ComputeHash($stream))).Replace('-','').ToLowerInvariant()}finally{$alg.Dispose()}
 if($digest -cne $c.sha256){throw 'Candidate hash changed'};$stream.Position=0
 $code='UPD-F06'  # extraction (disk space, permissions, antivirus, path length)
 $zip=[IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Read,$true)
 if($zip.Entries.Count -gt 50000){throw 'Too many ZIP entries'}
 $archiveRoot='app-'+[string]$c.build
 $id=[Guid]::NewGuid().ToString('N');$newName=$archiveRoot+'-'+$id
 $stage=Join-Path $root ('stage-'+$id);$dest=Join-Path $root $newName
 if((Test-Path -LiteralPath $stage) -or (Test-Path -LiteralPath $dest)){throw 'Staging collision'}
 [void][IO.Directory]::CreateDirectory($stage)
 $prefix=$stage+[IO.Path]::DirectorySeparatorChar
 $seen=[System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
 $total=[long]0;$files=0;$buffer=New-Object byte[] 65536
 foreach($entry in $zip.Entries){
  $raw=$entry.FullName.Replace('\','/');$isDir=$raw.EndsWith('/')
  $name=$raw.TrimEnd('/')
  if(!$name -or $raw.StartsWith('/') -or $name.Contains('//') -or !$seen.Add($name)){throw 'Invalid or duplicate ZIP entry'}
  if((($entry.ExternalAttributes -shr 16) -band 0xF000) -eq 0xA000 -or ($entry.ExternalAttributes -band 0x400)){throw 'Links are forbidden in update ZIP'}
  $parts=$name.Split('/');foreach($part in $parts){Check-Part $part}
  $total+=$entry.Length;if($total -gt 1610612736){throw 'Expanded ZIP exceeds limit'}
  if($parts.Length -eq 1){
   if($parts[0] -ceq $archiveRoot -and $isDir){continue}
   if($isDir -or $parts[0] -cnotin @('PKMSVV-FAST.txt','current.txt','START-PKMSVV.cmd','start-fast.ps1','README-FAST-START.txt')){throw 'Unexpected ZIP root entry'}
   continue
  }
  if($parts[0] -cne $archiveRoot){throw 'Unexpected ZIP app directory'}
  $rel=($parts[1..($parts.Length-1)] -join '\')
  $out=[IO.Path]::GetFullPath([IO.Path]::Combine($stage,$rel))
  if(!$out.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)){throw 'ZIP escapes staging'}
  if($isDir){if($entry.Length -ne 0){throw 'Invalid directory entry'};[void][IO.Directory]::CreateDirectory($out);continue}
  [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($out))
  $inputStream=$entry.Open();try{$output=[IO.File]::Open($out,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None);try{$written=[long]0;while(($n=$inputStream.Read($buffer,0,$buffer.Length)) -gt 0){$written+=$n;if($written -gt $entry.Length){throw 'ZIP length exceeded'};$output.Write($buffer,0,$n)};if($written -ne $entry.Length){throw 'ZIP length mismatch'}}finally{$output.Dispose()}}finally{$inputStream.Dispose()}
  $files++
 }
 if($files -lt 5){throw 'Incomplete Fast Start ZIP'}
 Assert-App $stage ([long]$c.build) $c.commit
 $zip.Dispose();$zip=$null;$stream.Dispose();$stream=$null
 $code='UPD-F07'  # switching the version pointer
 [IO.Directory]::Move($stage,$dest);$stage=$null
 if([IO.File]::ReadAllText($pointer).Trim() -cne $c.oldName){throw 'Current version changed during installation'}
 Write-Pointer $newName;$switched=$true
 if($c.launch -eq $true){
  $code='UPD-F08'
  $launched=Start-Process -FilePath (Join-Path $dest 'PKMSVV.exe') -WorkingDirectory $dest -PassThru -ErrorAction Stop
 }
 Write-Result $true '' '' @{build=[long]$c.build;commit=$c.commit;folder=$newName;files=$files;launched=($null -ne $launched);pid=$(if($launched){$launched.Id}else{0})}
} catch {
 $message=$_.Exception.Message
 if($switched){try{Write-Pointer $c.oldName}catch{}}
 Write-Result $false $code $message $null
 # The previous version is untouched: reopen it so the player is not left without a game.
 try {
  if($c -and $root -and $c.launch -eq $true -and !(Get-Process -Id ([int]$c.pid) -ErrorAction SilentlyContinue)){
   $old=Join-Path (Join-Path $root ([string]$c.oldName)) 'PKMSVV.exe'
   if([IO.File]::Exists($old)){[void](Start-Process -FilePath $old -WorkingDirectory (Split-Path -Parent $old))}
  }
 } catch {}
 Write-Error $_ -ErrorAction Continue
 exit 1
} finally {
 if($zip){$zip.Dispose()};if($stream){$stream.Dispose()}
 # Only the fresh, random staging directory from this invocation is ever removed.
 if($stage -and [IO.Directory]::Exists($stage)){try{[IO.Directory]::Delete($stage,$true)}catch{}}
 if($lock){$lock.Dispose()}
}
