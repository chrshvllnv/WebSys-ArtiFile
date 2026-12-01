# PostgreSQL setup guide for ArtiFile

ArtiFile uses PostgreSQL for every operational record. There is no in-memory demo backend and no mock data.

The system is currently running with:

```text
App:    http://localhost:5000
Health: http://localhost:5000/api/health
DB:     PostgreSQL 19.0 at 127.0.0.1:5432, database "artifile"
```

---

## Database location on this machine

ArtiFile uses the PostgreSQL 19 Windows service (`postgresql-x64-19`) installed on this laptop. It listens on the default port `5432`. The connection string, including the password, lives only in gitignored `server\.env`.

`run.ps1` reads `DATABASE_URL` from `server\.env`. While port `5432` is listening, it connects to that service. If the configured port is ever free, the script can start an isolated private cluster as a fallback.

---

## One-command setup and start

From the project root:

```powershell
.\run.ps1
```

This script:

1. Reads `server\.env`
2. Starts the private PostgreSQL cluster if needed
3. Creates the `artifile` database if missing
4. Installs dependencies if needed
5. Generates Prisma Client
6. Applies or creates the migration
7. Seeds admin, groups, requirements, forms, manual, certificate, events, settings, and the sample student
8. Starts the server on the configured `PORT`

---

## Manual setup

If you want to run each step yourself:

```powershell
cd "C:\Users\joeya\OneDrive\Desktop\artifile\server"
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev
```

Open:

```text
http://localhost:5000
```

---

## Database connection

`server\.env` contains the real password and is gitignored. Its structure is:

```env
DATABASE_URL="postgresql://postgres:<password>@127.0.0.1:5432/artifile?schema=public"
PORT=5000
CLIENT_ORIGIN="http://localhost:5000"
GSUITE_DOMAIN="@g.batstate-u.edu.ph"
SEED_SAMPLE_DATA="true"
```

If you want to use a different PostgreSQL instance, change `DATABASE_URL` to match its host, port, user, password, and database name.

---

## Seeded accounts

```text
Admin:   cultureandarts.alangilan@g.batstate-u.edu.ph / ChangeThisStrongPassword123!
Student: sample.student@g.batstate-u.edu.ph           / SamplePass123!
```

These demo accounts are seeded by default (unless `SEED_SAMPLE_DATA=false`), including on Vercel. Set `RESET_DEMO_PASSWORDS=true` for one deploy to restore these passwords if they were changed.

Public registration always creates `STUDENT` accounts and requires an email ending in `@g.batstate-u.edu.ph`.

---

## Useful database commands

```powershell
# Health check
Invoke-RestMethod http://localhost:5000/api/health

# Browse data with Prisma Studio
cd "C:\Users\joeya\OneDrive\Desktop\artifile\server"
npm run studio

# Query the database directly (you will be prompted for the postgres password)
& 'C:\Program Files\PostgreSQL\19\bin\psql.exe' -U postgres -h 127.0.0.1 -p 5432 -d artifile -c '\dt'
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `psql` is not recognized | Use the full path under `C:\Program Files\PostgreSQL\19\bin`, or add that folder to `PATH` |
| `password authentication failed for user "postgres"` | Check the password in `server\.env`; reset it in pgAdmin with `ALTER USER postgres WITH PASSWORD '...';` if needed |
| `could not connect / connection refused` | Start the service: `Start-Service postgresql-x64-19` (needs admin rights), or let `run.ps1` start a private fallback cluster |
| `database "artifile" does not exist` | Run `run.ps1`, or create it with `psql -U postgres -h 127.0.0.1 -p 5432 -d postgres -c "CREATE DATABASE artifile;"` |
| `Port 5000 is already in use` | Find the owner with `Get-NetTCPConnection -LocalPort 5000` and stop that process, or change `PORT` in `server\.env` |
| Migration fails with an inconsistent schema | `npx prisma migrate reset` (deletes data), then `npm run seed` |
| Seed says admin already exists | That is fine; the seed is idempotent |
| `@` domain rejection on login | Use an email ending in `@g.batstate-u.edu.ph` |
