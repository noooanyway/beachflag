param([switch]$SemBrowser)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$browserJob = $null
$script:beachflagUseInstalledPnpm = $false

function Invoke-Pnpm {
    param([string[]]$CommandArgs)
    if ($script:beachflagUseInstalledPnpm) {
        & pnpm.cmd @CommandArgs
    } else {
        & npm.cmd exec --yes --package=pnpm@10.13.1 -- pnpm @CommandArgs
    }
    if ($LASTEXITCODE -ne 0) { throw "Falhou: pnpm $($CommandArgs -join ' ')" }
}

try {
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
        throw 'Instala Node.js e volta a abrir este ficheiro.'
    }
    if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
        throw 'Instala Node.js com npm e tenta novamente.'
    }
    $nodeMajor = & node -p "process.versions.node.split('.')[0]"
    if ($LASTEXITCODE -ne 0 -or $nodeMajor -notin @('22', '24')) {
        throw 'Usa Node.js 24 ou 22, as versoes suportadas por este projeto.'
    }
    if (Get-Command pnpm.cmd -ErrorAction SilentlyContinue) {
        $pnpmVersion = & pnpm.cmd --version
        $script:beachflagUseInstalledPnpm = $LASTEXITCODE -eq 0 -and $pnpmVersion -eq '10.13.1'
    }
    if (-not (Test-Path .env)) {
        Copy-Item .env.example .env
        Write-Host 'Criado .env com a base de dados local de exemplo.'
    }
    $environmentText = Get-Content .env -Raw
    $existingRateSecret = [regex]::Match($environmentText, '(?m)^RATE_LIMIT_SECRET=(.*)$').Groups[1].Value.Trim().Trim('"').Trim("'")
    if ($existingRateSecret.Length -lt 32) {
        $rateSecretBytes = New-Object byte[] 32
        $randomGenerator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        try { $randomGenerator.GetBytes($rateSecretBytes) } finally { $randomGenerator.Dispose() }
        $rateSecret = [System.BitConverter]::ToString($rateSecretBytes).Replace('-', '').ToLowerInvariant()
        if ($environmentText -match '(?m)^RATE_LIMIT_SECRET=.*') {
            $environmentText = [regex]::Replace($environmentText, '(?m)^RATE_LIMIT_SECRET=.*', ('RATE_LIMIT_SECRET="' + $rateSecret + '"'))
        } else {
            $environmentText += "`r`nRATE_LIMIT_SECRET=`"$rateSecret`"`r`n"
        }
        [System.IO.File]::WriteAllText((Join-Path (Get-Location) '.env'), $environmentText)
    }
    $listener = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
    if ($listener) {
        throw 'A porta 3000 ja esta ocupada. Fecha o servidor anterior ou abre http://localhost:3000.'
    }
    Invoke-Pnpm -CommandArgs @('install', '--frozen-lockfile')
    Invoke-Pnpm -CommandArgs @('prisma:generate')
    if ($environmentText -match '(?m)^BEACHFLAG_MANAGED_POSTGRES="?docker-compose"?\s*$') {
        if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Abre/instala Docker Desktop para iniciar a base deste projeto.' }
        & docker compose up -d --wait --wait-timeout 60 postgres
        if ($LASTEXITCODE -ne 0) { throw 'Abre Docker Desktop e aguarda que PostgreSQL fique pronto.' }
    }
    Write-Host 'A verificar a base de dados e as migrations...'
    Invoke-Pnpm -CommandArgs @('exec', 'prisma', 'migrate', 'status')
    Write-Host 'A proteger uploads antigos e limpar imagens fora do prazo...'
    Invoke-Pnpm -CommandArgs @('uploads:maintain', '--apply')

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
