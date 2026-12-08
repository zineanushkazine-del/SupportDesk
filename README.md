# SupportDesk

A support ticket management system.

## Setup

Requirements: Node.js 18 or later and npm.

```sh
npm ci
```

## Docker

Requirements: Docker Desktop (or Docker Engine) with the Docker Compose v2
plugin.

Create the environment files from their examples if they do not already exist:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path infra/.env)) { Copy-Item infra/.env.example infra/.env }
```

Set a private `JWT_SECRET` of at least 32 characters in the root `.env`. In
`infra/.env`, replace the `POSTGRES_PASSWORD` placeholder with a random
hexadecimal password. Compose reads both files; the root `.env` takes
precedence for shared settings. Optional AI settings belong in the root
`.env`. Do not commit either environment file.

Build the images:

```powershell
docker compose --env-file infra/.env --env-file .env -f infra/docker-compose.yml build
```

Start the `postgres`, `migrate`, `backend`, and `frontend` services:

```powershell
docker compose --env-file infra/.env --env-file .env -f infra/docker-compose.yml up -d --wait --wait-timeout 180
```

Or build and start in one command:

```powershell
docker compose --env-file infra/.env --env-file .env -f infra/docker-compose.yml up --build -d --wait --wait-timeout 180
```

The frontend is available at <http://localhost:8080>; the API health endpoint
is <http://localhost:8080/api/health>. The `migrate` service applies pending
Prisma migrations after PostgreSQL is healthy and before the backend starts.

Check service status and follow all service logs:

```powershell
docker compose --env-file infra/.env --env-file .env -f infra/docker-compose.yml ps --all
docker compose --env-file infra/.env --env-file .env -f infra/docker-compose.yml logs -f
```

Follow logs for one service, for example:

```powershell
docker compose --env-file infra/.env --env-file .env -f infra/docker-compose.yml logs -f backend
```

Stop and remove the containers and network without deleting PostgreSQL data:

```powershell
docker compose --env-file infra/.env --env-file .env -f infra/docker-compose.yml down
```

PostgreSQL stores data in the named `postgres_data` volume, mounted at
`/var/lib/postgresql/data` (Compose scopes it to the project, for example
`infra_postgres_data`). The volume survives `docker compose down`; do not add
`--volumes` (`-v`) if you want to preserve the database.

## Build

Compile the TypeScript sources to `dist/`:

```sh
npm run build
```

## Test

Run the Jest suite:

```sh
npm.cmd test -- --runInBand
```

## Ticket CSV CLI

Import a CSV file and print the resulting tickets as formatted JSON:

```sh
npm start -- samples/support-tickets.csv
```

The CSV must include `title`, `description`, and `priority` columns. Headers are
case-insensitive; quoted fields, commas in quoted values, and escaped quotes
are supported. Each imported ticket receives a sequential ID such as
`TKT-0001`. The command builds the project before running the CLI.

## Project Goal

Help customers report problems and track their support tickets.

## Features

- Create support tickets
- Track ticket status
- Assign tickets to support agents
- Search and manage tickets
