<#
.SYNOPSIS
    Safely restore a PostgreSQL custom-format backup into a NEW separate database.

.DESCRIPTION
    Restores a .dump file using pg_restore into a brand-new database inside Docker.
    Strictly refuses to restore into worksphere_db or any existing database.
    Reads credentials securely from backend/.env without printing secrets.

.PARAMETER BackupFile
    Path to the PostgreSQL custom-format backup file (.dump).

.PARAMETER TargetDatabase
    Name of the NEW database to create and restore into. Must not be worksphere_db
    and must not already exist.

.PARAMETER ContainerName
    Docker container name running PostgreSQL. Defaults to "worksphere-postgres".

.PARAMETER EnvFile
    Path to the backend .env file. Defaults to "backend/.env" relative to repo root.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$BackupFile,

    [Parameter(Mandatory = $true)]
    [string]$TargetDatabase,

    [string]$ContainerName = "worksphere-postgres",
    [string]$EnvFile = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($EnvFile)) {
    $EnvFile = Join-Path $RepoRoot "backend\.env"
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
    Write-Host "[1/6] Validating backup file and target database name..." -ForegroundColor Cyan
    if (-not (Test-Path -LiteralPath $BackupFile)) {
        throw "Backup file does not exist: $BackupFile"
    }

    $resolvedBackup = (Resolve-Path -LiteralPath $BackupFile).Path
    $backupInfo = Get-Item -LiteralPath $resolvedBackup
    if ($backupInfo.Length -le 0) {
        throw "Backup file is empty (0 bytes): $resolvedBackup"
    }

    $cleanTarget = $TargetDatabase.Trim()
    if ($cleanTarget -notmatch '^[a-zA-Z_][a-zA-Z0-9_]*$') {
        throw "Invalid target database name '$cleanTarget'. Use letters, numbers, and underscores only."
    }

    Write-Host "[2/6] Reading database configuration from $EnvFile..." -ForegroundColor Cyan
    $config = Get-DatabaseConfigFromEnv -Path $EnvFile

    $protectedNames = @("worksphere_db", $config.Database, "postgres", "template0", "template1")
    if ($protectedNames -contains $cleanTarget.ToLowerInvariant()) {
        throw "REFUSED: Target database '$cleanTarget' is protected and cannot be overwritten."
    }

    Write-Host "[3/6] Checking Docker and container '$ContainerName'..." -ForegroundColor Cyan
    $dockerCheck = docker info --format '{{.ServerVersion}}' 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Desktop does not appear to be running. Start Docker Desktop and try again."
    }

    $containerState = docker inspect -f '{{.State.Running}}' $ContainerName 2>&1
    if ($LASTEXITCODE -ne 0 -or $containerState.Trim() -ne "true") {
        throw "Container '$ContainerName' is not running. Start it with: docker compose up -d"
    }

    Write-Host "[4/6] Checking that target database '$cleanTarget' does not already exist..." -ForegroundColor Cyan
    $existsQuery = "SELECT 1 FROM pg_database WHERE datname = '$cleanTarget';"
    $existsOutput = docker exec -e "PGPASSWORD=$($config.Password)" $ContainerName `
        psql -U $config.User -d postgres -tAc $existsQuery 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to query existing databases in '$ContainerName'."
    }
    if ($existsOutput.Trim() -eq "1") {
        throw "REFUSED: Target database '$cleanTarget' already exists. Choose a new database name."
    }

    Write-Host "[5/6] Creating new database '$cleanTarget'..." -ForegroundColor Cyan
    $createDbOutput = docker exec -e "PGPASSWORD=$($config.Password)" $ContainerName `
        createdb -U $config.User $cleanTarget 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to create target database '$cleanTarget'."
    }

    Write-Host "[6/6] Restoring backup into '$cleanTarget' using pg_restore..." -ForegroundColor Cyan
    $containerTmp = "/tmp/worksphere_restore_$([System.Guid]::NewGuid().ToString('N')).dump"
    docker cp $resolvedBackup "${ContainerName}:${containerTmp}" | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to copy backup file into container '$ContainerName'."
    }

    try {
        docker exec -e "PGPASSWORD=$($config.Password)" $ContainerName `
            pg_restore -U $config.User -d $cleanTarget --no-owner --no-acl $containerTmp
        if ($LASTEXITCODE -ne 0) {
            throw "pg_restore returned exit code $LASTEXITCODE."
        }
    }
    finally {
        docker exec $ContainerName rm -f $containerTmp | Out-Null
    }

    Write-Host ""
    Write-Host "SUCCESS: Backup restored safely into new database '$cleanTarget'." -ForegroundColor Green
    Write-Host "Original database '$($config.Database)' was NOT modified." -ForegroundColor Green
}
catch {
    Write-Host ""
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
