#Requires -Version 5.1
<#
.SYNOPSIS
  Coordinated backup and restore for ABIFR PostgreSQL + immutable storage blobs.
.EXAMPLE
  .\scripts\backup.ps1 -Action backup -OutDir .\backups
  .\scripts\backup.ps1 -Action restore -SnapshotDir .\backups\abifr-backup-20261207-120000
#>
param(
    [ValidateSet("backup", "restore")]
    [string]$Action = "backup",
    [string]$OutDir = ".\backups",
    [string]$SnapshotDir = ""
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$EnvPath = Join-Path $Root ".env"
if (Test-Path $EnvPath) {
    Get-Content $EnvPath | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $idx = $line.IndexOf("=")
            $k = $line.Substring(0, $idx).Trim()
            $v = $line.Substring($idx + 1).Trim()
            [Environment]::SetEnvironmentVariable($k, $v, "Process")
        }
    }
}

$PgHost = if ($env:POSTGRES_HOST) { $env:POSTGRES_HOST } else { "127.0.0.1" }
$PgPort = if ($env:POSTGRES_PORT) { $env:POSTGRES_PORT } else { "14543" }
$PgUser = if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { "abifr" }
$PgDb   = if ($env:POSTGRES_DB) { $env:POSTGRES_DB } else { "abifr" }
$StorageDir = if ($env:STORAGE_DIR) { $env:STORAGE_DIR } else { Join-Path $Root "storage" }

function Find-PgTool([string]$ToolName) {
    $cmd = Get-Command $ToolName -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $managed = Join-Path $Root ".runtime\postgres\pgsql\bin\$ToolName.exe"
    if (Test-Path $managed) { return $managed }
    throw "Required PostgreSQL tool '$ToolName' not found in PATH or .runtime\postgres\pgsql\bin."
}

if ($Action -eq "backup") {
    $PgDump = Find-PgTool "pg_dump"
    $Stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $TargetDir = Join-Path (Resolve-Path ".").Path (Join-Path $OutDir "abifr-backup-$Stamp")
    New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null

    $DumpFile = Join-Path $TargetDir "database.sql"
    $BlobsZip = Join-Path $TargetDir "storage-blobs.zip"
    $ManifestFile = Join-Path $TargetDir "manifest.sha256"

    $env:PGPASSWORD = $env:POSTGRES_PASSWORD
    try {
        Write-Host "[backup] Dumping PostgreSQL ($PgHost`:$PgPort/$PgDb)..." -ForegroundColor Cyan
        & $PgDump -h $PgHost -p $PgPort -U $PgUser -d $PgDb --clean --if-exists -f $DumpFile
        if ($LASTEXITCODE -ne 0) { throw "pg_dump exited with code $LASTEXITCODE" }
    } finally {
        $env:PGPASSWORD = ""
    }

    if (Test-Path $StorageDir) {
        Write-Host "[backup] Archiving immutable storage directory ($StorageDir)..." -ForegroundColor Cyan
        Compress-Archive -Path (Join-Path $StorageDir "*") -DestinationPath $BlobsZip -Force
    } else {
        Write-Host "[backup] Storage directory missing; creating empty placeholder archive notice." -ForegroundColor Yellow
        "" | Out-File -FilePath (Join-Path $TargetDir "NO_STORAGE_DIR") -Encoding UTF8
    }

    $ManifestLines = @()
    foreach ($f in @($DumpFile, $BlobsZip)) {
        if (Test-Path $f) {
            $h = (Get-FileHash -Path $f -Algorithm SHA256).Hash.ToLowerInvariant()
            $name = Split-Path -Leaf $f
            $ManifestLines += "$h  $name"
        }
    }
    Set-Content -Path $ManifestFile -Value $ManifestLines -Encoding UTF8
    Write-Host "[backup] Completed verified snapshot at: $TargetDir" -ForegroundColor Green
}
else {
    if (-not $SnapshotDir -or -not (Test-Path $SnapshotDir)) {
        throw "Provide a valid -SnapshotDir for restore."
    }
    $ManifestFile = Join-Path $SnapshotDir "manifest.sha256"
    if (-not (Test-Path $ManifestFile)) {
        throw "Missing manifest.sha256 in $SnapshotDir — aborting restore."
    }

    foreach ($line in Get-Content $ManifestFile) {
        $parts = $line.Trim() -split "\s+", 2
        if ($parts.Count -eq 2) {
            $expected = $parts[0].ToLowerInvariant()
            $target = Join-Path $SnapshotDir $parts[1]
            if (-not (Test-Path $target)) { throw "Missing backup artifact: $target" }
            $actual = (Get-FileHash -Path $target -Algorithm SHA256).Hash.ToLowerInvariant()
            if ($actual -ne $expected) {
                throw "SHA-256 verification failed for $($parts[1]) (expected $expected, got $actual)."
            }
        }
    }
    Write-Host "[restore] SHA-256 manifest verified." -ForegroundColor Cyan

    $Psql = Find-PgTool "psql"
    $DumpFile = Join-Path $SnapshotDir "database.sql"
    $env:PGPASSWORD = $env:POSTGRES_PASSWORD
    try {
        Write-Host "[restore] Restoring PostgreSQL ($PgHost`:$PgPort/$PgDb)..." -ForegroundColor Cyan
        & $Psql -h $PgHost -p $PgPort -U $PgUser -d $PgDb -v ON_ERROR_STOP=1 -f $DumpFile
        if ($LASTEXITCODE -ne 0) { throw "psql exited with code $LASTEXITCODE" }
    } finally {
        $env:PGPASSWORD = ""
    }

    $BlobsZip = Join-Path $SnapshotDir "storage-blobs.zip"
    if (Test-Path $BlobsZip) {
        New-Item -ItemType Directory -Force -Path $StorageDir | Out-Null
        Expand-Archive -Path $BlobsZip -DestinationPath $StorageDir -Force
        Write-Host "[restore] Storage blobs restored to $StorageDir" -ForegroundColor Cyan
    }
    Write-Host "[restore] Coordinated restore complete." -ForegroundColor Green
}
