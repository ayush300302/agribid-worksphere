# Database Backup Guide (PostgreSQL 17 / Docker)

This guide documents how to create and verify backups of the **AgriBid WorkSphere** PostgreSQL database (`worksphere_db`) running inside the `worksphere-postgres` Docker container on Windows PowerShell.

## Prerequisites

- **Docker Desktop** is running.
- The **`worksphere-postgres`** container is running (`docker compose up -d`).
- **`backend/.env`** contains a valid `DATABASE_URL` (credentials are read securely and never printed).

## Full Database Backup

Creates a compressed custom-format archive (`pg_dump -Fc`) including **both schema and data**:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1
```

Output is saved to `backups/worksphere_db_full_<YYYYMMDD_HHMMSS>.dump`.

## Schema-Only Backup

Creates a custom-format archive containing **only the schema** (no table rows):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1 -SchemaOnly
```

Output is saved to `backups/worksphere_db_schema_<YYYYMMDD_HHMMSS>.dump`.

## Backup Verification

### 1. Check file existence and size

```powershell
Get-ChildItem .\backups\*.dump | Select-Object Name, Length, LastWriteTime
```

### 2. Inspect archive contents with `pg_restore --list`

```powershell
Get-Content -AsByteStream .\backups\<your-backup-file>.dump | docker exec -i worksphere-postgres pg_restore --list
```

*(On Windows PowerShell 5.1, copy the file into the container temporarily or pipe via `cmd /c` to avoid text encoding issues:)*

```powershell
cmd /c "docker exec -i worksphere-postgres pg_restore --list < backups\<your-backup-file>.dump"
```

## Safety Notes

- Existing backup files are **never overwritten** (timestamps + unique fallback suffix).
- The `backups/` directory and `*.dump`, `*.backup`, `*.sql` files are excluded from Git via `.gitignore`.
- Never run `docker compose down -v` or `docker volume prune` unless you intend to destroy the live volume.

## Troubleshooting

- **"Docker Desktop does not appear to be running"**: Start Docker Desktop and wait for the engine to report healthy.
- **"Container 'worksphere-postgres' is not running"**: Run `docker compose up -d` from the repository root (never `-v`).
- **"DATABASE_URL was not found"**: Confirm `backend/.env` exists and defines `DATABASE_URL`.
