<#
.SYNOPSIS
    Create a timestamped PostgreSQL backup for AgriBid WorkSphere from Docker.

.DESCRIPTION
    Reads database configuration securely from backend/.env without printing secrets,
    verifies Docker Desktop and the worksphere-postgres container are running,
    creates backups/ if missing, and runs pg_dump -Fc (custom format) inside the container.
    Supports both full backups and schema-only backups. Never overwrites existing files.

.PARAMETER SchemaOnly
    If specified, exports only the database schema (no table data).

.PARAMETER ContainerName
    Docker container name running PostgreSQL. Defaults to "worksphere-postgres".

.PARAMETER EnvFile
    Path to the backend .env file. Defaults to "backend/.env" relative to repo root.

.PARAMETER OutputDir
    Directory where backup files are stored. Defaults to "backups" relative to repo root.
#>
[CmdletBinding()]
param(
    [switch]$SchemaOnly,
    [string]$ContainerName = "worksphere-postgres",
    [string]$EnvFile = "",
    [string]$OutputDir = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($EnvFile)) {
    $EnvFile = Join-Path $RepoRoot "backend\.env"
}
if ([string]::IsNullOrWhiteSpace($OutputDir)) {
    $OutputDir = Join-Path $RepoRoot "backups"
}

function Get-DatabaseConfigFromEnv {
    param([string]$Path)

    if (-not (Test-Path -LiteralPath $Path)) {
        throw "Environment file not found: $Path"
    }

    $dbUrlLine = Get-Content -LiteralPath $Path |
        Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } |
        Select-Object -First 1

    if (-not $dbUrlLine) {
        throw "DATABASE_URL was not found in $Path"
    }

    $rawUrl = ($dbUrlLine -split '=', 2)[1].Trim().Trim('"').Trim("'")
    # Normalize SQLAlchemy driver prefix (e.g. postgresql+psycopg://) for Uri parsing
    $normalized = $rawUrl -replace '^postgresql\+[^:]+://', 'postgresql://' -replace '^postgres://', 'postgresql://'
    $uri = [System.Uri]$normalized

    $userInfo = $uri.UserInfo -split ':', 2
    $dbUser = if ($userInfo.Length -ge 1 -and $userInfo[0]) { [System.Uri]::UnescapeDataString($userInfo[0]) } else { "" }
    $dbPassword = if ($userInfo.Length -ge 2) { [System.Uri]::UnescapeDataString($userInfo[1]) } else { "" }
    $dbName = $uri.AbsolutePath.TrimStart('/')

    if ([string]::IsNullOrWhiteSpace($dbUser) -or [string]::IsNullOrWhiteSpace($dbName)) {
        throw "Could not parse database user or database name from DATABASE_URL."
    }

    return [pscustomobject]@{
        User     = $dbUser
        Password = $dbPassword
        Database = $dbName
    }
}

try {
    Write-Host "[1/5] Reading database configuration from $EnvFile..." -ForegroundColor Cyan
    $config = Get-DatabaseConfigFromEnv -Path $EnvFile

    Write-Host "[2/5] Checking Docker and container '$ContainerName'..." -ForegroundColor Cyan
    $dockerCheck = docker info --format '{{.ServerVersion}}' 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Desktop does not appear to be running. Start Docker Desktop and try again."
    }

    $containerState = docker inspect -f '{{.State.Running}}' $ContainerName 2>&1
    if ($LASTEXITCODE -ne 0 -or $containerState.Trim() -ne "true") {
        throw "Container '$ContainerName' is not running. Start it with: docker compose up -d"
    }

    $readyCheck = docker exec $ContainerName pg_isready -U $config.User -d $config.Database 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "PostgreSQL is not ready inside '$ContainerName'."
    }

    Write-Host "[3/5] Preparing backup directory..." -ForegroundColor Cyan
    if (-not (Test-Path -LiteralPath $OutputDir)) {
        New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
    }

    $timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $modeLabel = if ($SchemaOnly) { "schema" } else { "full" }
    $fileName = "$($config.Database)_${modeLabel}_${timestamp}.dump"
    $backupPath = Join-Path $OutputDir $fileName

    if (Test-Path -LiteralPath $backupPath) {
        $suffix = [System.Guid]::NewGuid().ToString("N").Substring(0, 6)
        $fileName = "$($config.Database)_${modeLabel}_${timestamp}_${suffix}.dump"
        $backupPath = Join-Path $OutputDir $fileName
    }

    Write-Host "[4/5] Running pg_dump ($modeLabel) for database '$($config.Database)'..." -ForegroundColor Cyan
    $dumpArgs = @(
        "exec",
        "-e", "PGPASSWORD=$($config.Password)",
        $ContainerName,
        "pg_dump",
        "-U", $config.User,
        "-d", $config.Database,
        "-Fc",
        "--no-owner",
        "--no-acl"
    )
    if ($SchemaOnly) {
        $dumpArgs += "--schema-only"
    }

    # Stream binary custom-format output directly to a new file via cmd redirection
    $tmpPath = "$backupPath.tmp"
    if (Test-Path -LiteralPath $tmpPath) {
        Remove-Item -LiteralPath $tmpPath -Force
    }

    $process = Start-Process -FilePath "docker" `
        -ArgumentList $dumpArgs `
        -NoNewWindow `
        -Wait `
        -PassThru `
        -RedirectStandardOutput $tmpPath

    if ($process.ExitCode -ne 0) {
        if (Test-Path -LiteralPath $tmpPath) {
            Remove-Item -LiteralPath $tmpPath -Force
        }
        throw "pg_dump failed with exit code $($process.ExitCode)."
    }

    Move-Item -LiteralPath $tmpPath -Destination $backupPath -ErrorAction Stop

    Write-Host "[5/5] Verifying backup file..." -ForegroundColor Cyan
    if (-not (Test-Path -LiteralPath $backupPath)) {
        throw "Backup file was not created: $backupPath"
    }

    $fileInfo = Get-Item -LiteralPath $backupPath
    if ($fileInfo.Length -le 0) {
        throw "Backup file is empty (0 bytes): $backupPath"
    }

    $sizeKB = [Math]::Round($fileInfo.Length / 1KB, 2)
    Write-Host ""
    Write-Host "SUCCESS: $modeLabel backup created and verified." -ForegroundColor Green
    Write-Host "  File: $backupPath" -ForegroundColor Green
    Write-Host "  Size: $($fileInfo.Length) bytes ($sizeKB KB)" -ForegroundColor Green
}
catch {
    Write-Host ""
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
