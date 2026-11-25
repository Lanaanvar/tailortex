
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$api = Join-Path $root "apps\api"
$web = Join-Path $root "apps\web"
$python = Join-Path $api ".venv\Scripts\python.exe"

try {
    Write-Host "`n[1/4] Backend tests" -ForegroundColor Cyan
    Push-Location $api
    try {
        & $python -m pytest -v
        if ($LASTEXITCODE -ne 0) {
            throw "Backend tests failed."
        }
    }
    finally {
        Pop-Location
    }

    Write-Host "`n[2/4] Frontend linting" -ForegroundColor Cyan
    Push-Location $web
    try {
        & npm.cmd exec -- eslint .
        if ($LASTEXITCODE -ne 0) {
            throw "Frontend linting failed."
        }

        
        Write-Host "`n[3/4] Generate Next.js types" -ForegroundColor Cyan

        & npm.cmd exec -- next typegen

        if ($LASTEXITCODE -ne 0) {
            throw "Next.js type generation failed."
        }


        Write-Host "`n[4/6] Frontend component tests" -ForegroundColor Cyan

        & npm.cmd run test

        if ($LASTEXITCODE -ne 0) {
            throw "Frontend component tests failed."
        }


        Write-Host "`n[4/5] Frontend TypeScript" -ForegroundColor Cyan

        & npm.cmd exec -- tsc --noEmit

        if ($LASTEXITCODE -ne 0) {
            throw "TypeScript validation failed."
        }


        Write-Host "`n[4/4] Frontend production build" -ForegroundColor Cyan
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) {
            throw "Next.js production build failed."
        }
    }
    finally {
        Pop-Location
    }

    Write-Host "`nAll TailorTeX checks passed!" -ForegroundColor Green
}
catch {
    Write-Host "`nVerification failed: $_" -ForegroundColor Red
    exit 1
}
