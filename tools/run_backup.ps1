$ErrorActionPreference = 'Stop'
$haBackupScript = Join-Path $PSScriptRoot 'sync_backups.py'
$haRepoRoot = Split-Path $PSScriptRoot -Parent
$haBackupFolder = Join-Path $haRepoRoot '.backups\homeassistant'
New-Item -ItemType Directory -Path $haBackupFolder -Force | Out-Null
$haLogFile = Join-Path $haBackupFolder 'scheduler.log'
$haPython = (Get-Command python.exe -ErrorAction Stop).Source
& $haPython $haBackupScript *> $haLogFile
exit $LASTEXITCODE
