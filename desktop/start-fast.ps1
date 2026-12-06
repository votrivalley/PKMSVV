$ErrorActionPreference='Stop'
$root=$PSScriptRoot
function Plain([string]$p,[bool]$dir){$i=Get-Item -LiteralPath $p -Force;if(($i.Attributes -band [IO.FileAttributes]::ReparsePoint) -or ($i.PSIsContainer -ne $dir)){throw 'Invalid Fast Start path'}}
$lock=$null
try{
 Plain $root $true
 $marker=Join-Path $root 'PKMSVV-FAST.txt';Plain $marker $false
 if([IO.File]::ReadAllText($marker).Trim() -cne 'PKMSVV-FAST-1'){throw 'Invalid Fast Start folder'}
 $lockPath=Join-Path $root 'update.lock'
 if(Test-Path -LiteralPath $lockPath){Plain $lockPath $false}
 for($i=0;$i -lt 120;$i++){try{$lock=[IO.File]::Open($lockPath,[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None);break}catch{Start-Sleep -Milliseconds 500}}
 if(!$lock){throw 'Update still in progress. Please try again.'}
 $pointer=Join-Path $root 'current.txt';Plain $pointer $false
 $name=[IO.File]::ReadAllText($pointer).Trim()
 if($name -cnotmatch '^app-([1-9][0-9]*)(-[a-f0-9]{32})?$'){throw 'Invalid version pointer'}
 $build=[long]$Matches[1];$dir=Join-Path $root $name;Plain $dir $true
 $meta=Join-Path $dir 'PKMSVV-FAST-APP.json';Plain $meta $false
 $m=[IO.File]::ReadAllText($meta)|ConvertFrom-Json
 if([long]$m.build -ne $build -or $m.format -cne 'PKMSVV-FAST-1' -or $m.commit -cnotmatch '^[a-f0-9]{40}$'){throw 'Invalid version identity'}
 $exe=Join-Path $dir 'PKMSVV.exe';Plain $exe $false
 Start-Process -FilePath $exe -WorkingDirectory $dir
}catch{Write-Error $_ -ErrorAction Continue;exit 1}finally{if($lock){$lock.Dispose()}}
