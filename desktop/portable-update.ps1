param([Parameter(Mandatory=$true)][string]$Config)
$ErrorActionPreference='Stop'
function Get-UpdateHash([string]$Literal) {
 $stream=[IO.File]::OpenRead($Literal);$algorithm=[Security.Cryptography.SHA256]::Create()
 try { return ([BitConverter]::ToString($algorithm.ComputeHash($stream))).Replace('-','').ToLowerInvariant() } finally {$stream.Dispose();$algorithm.Dispose()}
}
function Write-Result([bool]$ok,[string]$code,[string]$message,$build) {
 try {
  $payload=@{ok=$ok;build=$build}
  if(!$ok){$payload.code=$code;$payload.error=$message}
  $json=$payload|ConvertTo-Json -Compress
  # UTF-8 without BOM: the game reads this file with JSON.parse.
  [IO.File]::WriteAllText($Config+'.result',$json,(New-Object Text.UTF8Encoding($false)))
 } catch {}
}
$c=$null;$target=$null;$candidate=$null;$replaced=$false;$backup=$null;$stage=$null;$code='UPD-P00'
try {
 $code='UPD-P01'  # plan unreadable / invalid
 $c=[IO.File]::ReadAllText($Config)|ConvertFrom-Json
 $target=[IO.Path]::GetFullPath($c.target)
 $candidate=[IO.Path]::GetFullPath($c.candidate)
 $backup=$target+'.pkmsvv-backup'
 $stage=$target+'.pkmsvv-new'
 if([IO.Path]::GetExtension($target) -ne '.exe' -or $target -eq $candidate){throw 'Invalid portable target'}
 $code='UPD-P02'  # handshake with the running game
 if($c.handshake){
  [IO.File]::WriteAllText($Config+'.ready',[string]$c.handshake)
  $deadline=[DateTime]::UtcNow.AddSeconds(25)
  while(![IO.File]::Exists($Config+'.ack')){
   if([DateTime]::UtcNow -gt $deadline){throw 'Game did not acknowledge installer'}
   Start-Sleep -Milliseconds 100
  }
  if([IO.File]::ReadAllText($Config+'.ack') -cne $c.handshake){throw 'Installer acknowledgement mismatch'}
 }
 # Hash verification happens after the handshake: large EXE files must not block installer startup acknowledgement.
 # All hashes remain mandatory before replacing the installed executable.
 $code='UPD-P03'  # integrity of the staged update / current executable
 if((Get-UpdateHash $candidate) -ne $c.sha256){throw 'Candidate changed'}
 if((Get-UpdateHash $target) -ne $c.oldSha256){throw 'Original executable changed before exit'}
 $code='UPD-P04'  # game process still holds the EXE
 try { Wait-Process -Id ([int]$c.pid) -Timeout 60 -ErrorAction SilentlyContinue } catch {}
 if(Get-Process -Id ([int]$c.pid) -ErrorAction SilentlyContinue){throw 'Game still running; update deferred'}
 if((Get-UpdateHash $target) -ne $c.oldSha256){throw 'Original executable changed'}
 $code='UPD-P05'  # copy / replace (permissions, antivirus, locked file)
 Copy-Item -LiteralPath $candidate -Destination $stage -Force
 if((Get-UpdateHash $stage) -ne $c.sha256){throw 'Staging hash mismatch'}
 # Same-volume atomic replacement; allow the portable wrapper/AV to release locks.
 for($attempt=0;$attempt -lt 60;$attempt++){
  try {[IO.File]::Replace($stage,$target,$backup,$true);$replaced=$true;break} catch {if($attempt -eq 59){throw};Start-Sleep -Milliseconds 250}
 }
 $code='UPD-P06'  # restart
 Write-Result $true '' '' $c.build
 if($c.launch -ne $false){try{Start-Process -FilePath $target -WorkingDirectory ([IO.Path]::GetDirectoryName($target))}catch{}}
} catch {
 $message=$_.Exception.Message
 if($replaced -and $backup -and (Test-Path -LiteralPath $backup)){try{[IO.File]::Replace($backup,$target,$target+'.pkmsvv-failed',$true)}catch{}}
 if($stage -and (Test-Path -LiteralPath $stage)){try{Remove-Item -LiteralPath $stage -Force}catch{}}
 Write-Result $false $code $message $(if($c){$c.build}else{0})
 # The old executable is untouched (or restored): start it again so the player is not left without a game.
 try {
  $alive=$c -and (Get-Process -Id ([int]$c.pid) -ErrorAction SilentlyContinue)
  if($c -and $target -and !$alive -and $c.launch -ne $false -and [IO.File]::Exists($target)){Start-Process -FilePath $target -WorkingDirectory ([IO.Path]::GetDirectoryName($target))}
 } catch {}
 exit 1
}
