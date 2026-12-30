# Safe Database Restore Guide (PostgreSQL 17 / Docker)

This guide documents how to restore a **PostgreSQL custom-format backup (`.dump`)** safely into a **brand-new separate database** without modifying or overwriting `worksphere_db`.

## Prerequisites

- **Docker Desktop** is running.
- The **`worksphere-postgres`** container is running (`docker compose up -d`).
- A verified `.dump` file exists in `backups/`.
- **`backend/.env`** contains a valid `DATABASE_URL`.

## Safe Restore Command

Always restore into a **new database name** (never `worksphere_db`):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\restore-db-safe.ps1 `
  -BackupFile .\backups\worksphere_db_full_<YYYYMMDD_HHMMSS>.dump `
  -TargetDatabase worksphere_db_restore_test
```

## What the Script Protects Against

- Refuses to restore if the backup file does not exist or is `0` bytes.
- Refuses to restore into **`worksphere_db`**, `postgres`, `template0`, `template1`, or the database referenced in `DATABASE_URL`.
- Refuses to restore into **any existing database** (checks `pg_database` before running `createdb`).
- Copies the `.dump` file into a temporary path inside the container and deletes the temp file after restoring.
- Reads credentials securely from `backend/.env` without printing passwords.

## Verifying a Restored Database

After restoring into `worksphere_db_restore_test`:

```powershell
docker exec worksphere-postgres psql -U worksphere_user -d worksphere_db_restore_test -c "\dt"
```

Check row counts for key tables (read-only):

```powershell
docker exec worksphere-postgres psql -U worksphere_user -d worksphere_db_restore_test -c "SELECT count(*) FROM users;"
```

## Troubleshooting

- **"REFUSED: Target database '...' already exists"**: Choose a fresh database name (e.g. `worksphere_db_restore_20261223`).
- **"REFUSED: Target database '...' is protected"**: You cannot overwrite `worksphere_db` with this script.
- **"Invalid target database name"**: Use only letters, numbers, and underscores (`^[a-zA-Z_][a-zA-Z0-9_]*$`).
- **Docker or container not running**: Start Docker Desktop and run `docker compose up -d`.
