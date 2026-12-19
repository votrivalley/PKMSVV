param([Parameter(Mandatory=$true)][string]$Config)
$ErrorActionPreference='Stop'
function Get-UpdateHash([string]$Literal) {
 $stream=[IO.File]::OpenRead($Literal);$algorithm=[Security.Cryptography.SHA256]::Create()
 try { return ([BitConverter]::ToString($algorithm.ComputeHash($stream))).Replace('-','').ToLowerInvariant() } finally {$stream.Dispose();$algorithm.Dispose()}
}
$c=Get-Content -LiteralPath $Config -Raw -Encoding UTF8
$c=$c|ConvertFrom-Json
$target=[IO.Path]::GetFullPath($c.target)
$candidate=[IO.Path]::GetFullPath($c.candidate)
$backup=$target+'.pkmsvv-backup'
$stage=$target+'.pkmsvv-new'
if([IO.Path]::GetExtension($target) -ne '.exe' -or $target -eq $candidate){throw 'Invalid portable target'}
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
if((Get-UpdateHash $candidate) -ne $c.sha256){throw 'Candidate changed'}
if((Get-UpdateHash $target) -ne $c.oldSha256){throw 'Original executable changed before exit'}
try { Wait-Process -Id ([int]$c.pid) -Timeout 60 -ErrorAction SilentlyContinue } catch {}
if(Get-Process -Id ([int]$c.pid) -ErrorAction SilentlyContinue){throw 'Game still running; update deferred'}
if((Get-UpdateHash $target) -ne $c.oldSha256){throw 'Original executable changed'}
$replaced=$false
try {
 Copy-Item -LiteralPath $candidate -Destination $stage -Force
 if((Get-UpdateHash $stage) -ne $c.sha256){throw 'Staging hash mismatch'}
 # Same-volume atomic replacement; allow the portable wrapper/AV to release locks.
 for($attempt=0;$attempt -lt 60;$attempt++){
  try {[IO.File]::Replace($stage,$target,$backup,$true);$replaced=$true;break} catch {if($attempt -eq 59){throw};Start-Sleep -Milliseconds 250}
 }
 if($c.launch -ne $false){Start-Process -FilePath $target -WorkingDirectory ([IO.Path]::GetDirectoryName($target))}
 try {@{ok=$true;build=$c.build}|ConvertTo-Json|Set-Content -LiteralPath ($Config+'.result') -Encoding UTF8} catch {}
} catch {
 if($replaced -and (Test-Path -LiteralPath $backup)){[IO.File]::Replace($backup,$target,$target+'.pkmsvv-failed',$true)}
 try {@{ok=$false;error=$_.Exception.Message}|ConvertTo-Json|Set-Content -LiteralPath ($Config+'.result') -Encoding UTF8} catch {}
 exit 1
}
