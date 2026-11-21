
# TailorTeX — Local Development

## Prerequisites

- Windows with PowerShell
- VS Code
- Git
- Node.js and npm
- Python 3.12
- Docker Desktop with Linux containers

## Project Structure

- apps/web — Next.js frontend
- apps/api — FastAPI backend
- services/latex-compiler — Future compilation service
- infrastructure/terraform — Cloud infrastructure
- scripts — Local development utilities

## Start Backend

From the repository root:

```powershell
docker compose up -d api
```

Check backend health:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

API documentation:
http://127.0.0.1:8000/docs

## Start Frontend

Open a separate terminal:

```powershell
cd apps/web
npm run dev
```

Frontend:
http://localhost:3000

## Environment Configuration

Copy `apps/web/.env.example` to
`apps/web/.env.local` if the local configuration
file does not already exist.

Restart Next.js after changing environment variables.

Never commit real environment files or credentials.

## Run All Checks

From the repository root:

```powershell
.\scripts\verify.ps1
```

## Stop Services

Stop Next.js with Ctrl+C.

Stop the Docker backend from the repository root:

```powershell
docker compose down
```

## Development Guidelines

- Preserve the original resume template.
- Never fabricate resume information.
- Keep secrets outside Git.
- Run tests before committing changes.
- Make small, descriptive Git commits.
```
