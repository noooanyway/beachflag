param([switch]$SemBrowser)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$browserJob = $null

function Invoke-Pnpm {
    param([string[]]$CommandArgs)
    & pnpm.cmd @CommandArgs
    if ($LASTEXITCODE -ne 0) { throw "Falhou: pnpm $($CommandArgs -join ' ')" }
}

try {
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
        throw 'Instala Node.js e volta a abrir este ficheiro.'
    }
    if (-not (Get-Command pnpm.cmd -ErrorAction SilentlyContinue)) {
        throw 'Instala pnpm (npm install -g pnpm@10.13.1) e tenta novamente.'
    }
    if (-not (Test-Path .env)) {
        Copy-Item .env.example .env
        Write-Host 'Criado .env com a base de dados local de exemplo.'
    }
    if (-not (Test-Path node_modules)) {
        Invoke-Pnpm -CommandArgs @('install', '--frozen-lockfile')
    }
    Invoke-Pnpm -CommandArgs @('prisma:generate')
    Write-Host 'A verificar a base de dados e as migrations...'
    Invoke-Pnpm -CommandArgs @('exec', 'prisma', 'migrate', 'status')

    $listener = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
    if ($listener) {
        throw 'A porta 3000 ja esta ocupada. Fecha o servidor anterior ou abre http://localhost:3000.'
    }
    if (-not $SemBrowser) {
        $browserJob = Start-Job -ScriptBlock {
            for ($attempt = 0; $attempt -lt 120; $attempt++) {
                try {
                    $response = Invoke-WebRequest 'http://localhost:3000' -UseBasicParsing -TimeoutSec 2
                    if ($response.StatusCode -eq 200) {
                        Start-Process 'http://localhost:3000'
                        break
                    }
                } catch { }
                Start-Sleep -Seconds 1
            }
        }
    }
    Write-Host 'BeachFlag: http://localhost:3000 - para parar, prime Ctrl+C nesta janela.'
    Invoke-Pnpm -CommandArgs @('dev', '--hostname', '127.0.0.1', '--port', '3000')
} catch {
    Write-Host "Arranque interrompido: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Confirma DATABASE_URL no .env e inicia o PostgreSQL. Com Docker: docker compose up -d postgres.'
    Write-Host 'Se faltarem migrations numa base de desenvolvimento: pnpm exec prisma migrate deploy'
    exit 1
} finally {
    if ($browserJob) {
        Stop-Job $browserJob
        Remove-Job $browserJob
    }
}
