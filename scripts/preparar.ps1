param([switch]$Verificar, [switch]$SemCatalogos)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Invoke-Pnpm {
    param([string[]]$CommandArgs)
    # npm supplies the pinned package without changing a global pnpm installation.
    & npm.cmd exec --yes --package=pnpm@10.13.1 -- pnpm @CommandArgs
    if ($LASTEXITCODE -ne 0) { throw "Falhou: pnpm $($CommandArgs -join ' ')" }
}

try {
    Write-Host 'BeachFlag - primeira preparacao no Windows'
    if ($env:NODE_ENV -eq 'production') { throw 'Este preparador e apenas para desenvolvimento local.' }
    if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
        throw 'Instala Node.js 24 (ou 22) em https://nodejs.org/en/download e volta a abrir este ficheiro.'
    }
    $nodeMajor = & node -p "process.versions.node.split('.')[0]"
    if ($LASTEXITCODE -ne 0 -or $nodeMajor -notin @('22', '24')) {
        throw 'Usa Node.js 24 ou 22, as versoes suportadas por este projeto.'
    }
    Write-Host "Node.js $nodeMajor OK. pnpm 10.13.1 sera fornecido automaticamente pelo npm."
    $newEnvironment = -not (Test-Path -LiteralPath '.env')
    $managedDocker = $false
    if (-not $newEnvironment) {
        $managedDocker = (Get-Content -LiteralPath '.env' -Raw) -match '(?m)^BEACHFLAG_MANAGED_POSTGRES="?docker-compose"?\s*$'
        Write-Host 'O .env existente sera preservado. A base tem de ser local e estar disponivel.'
    }
    if ($newEnvironment -or $managedDocker) {
        if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
            throw 'Instala e abre Docker Desktop: https://docs.docker.com/desktop/setup/install/windows-install/'
        }
        $dockerOs = & docker info --format '{{.OSType}}' 2>$null
        if ($LASTEXITCODE -ne 0 -or $dockerOs -ne 'linux') {
            throw 'Abre Docker Desktop, ativa Linux containers e aguarda que fique pronto. Se pedir WSL/reinicio, conclui esses passos.'
        }
        & docker compose version
        if ($LASTEXITCODE -ne 0) { throw 'Docker Compose nao esta disponivel. Atualiza Docker Desktop.' }
        if ($newEnvironment) {
            if (Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue) {
                throw 'A porta 5432 ja esta ocupada. Se ja tens PostgreSQL, configura .env conforme docs/SETUP.md e repete. Nenhuma base foi alterada.'
            }
            # Do not recreate an existing project container/volume with guessed credentials.
            $container = & docker ps -a --filter 'name=^/beachflag-postgres$' --format '{{.Names}}'
            if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel consultar os contentores Docker.' }
            if ($container) { throw 'Ja existe beachflag-postgres. Recupera o .env correspondente antes de preparar novamente.' }
        }
    }
    if ($Verificar) {
        Write-Host 'Verificacao de requisitos concluida. Nao foram instalados pacotes, criados ficheiros ou alterados dados.'
        exit 0
    }
    if ($newEnvironment) {
        $template = Get-Content -LiteralPath '.env.example' -Raw
        [System.IO.File]::WriteAllText((Join-Path (Get-Location) '.env'), ($template + "`r`nBEACHFLAG_MANAGED_POSTGRES=`"docker-compose`"`r`n"))
        $managedDocker = $true
        Write-Host 'Criado .env local. Docker Compose gere apenas o PostgreSQL deste projeto.'
    }
    Invoke-Pnpm -CommandArgs @('install', '--frozen-lockfile')
    # Validate the effective dotenv configuration without printing credentials.
    & node scripts/check-local-database.mjs
    if ($LASTEXITCODE -ne 0) { throw 'DATABASE_URL tem de apontar para PostgreSQL local. O preparador recusou alterar uma base remota.' }
    if ($managedDocker) {
        & docker compose up -d --wait --wait-timeout 60 postgres
        if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL Docker nao ficou pronto. Consulta Docker Desktop; os dados do volume foram preservados.' }
    }
    Invoke-Pnpm -CommandArgs @('prisma:generate')
    Invoke-Pnpm -CommandArgs @('exec', 'prisma', 'migrate', 'deploy')
    if (-not $SemCatalogos) {
        Write-Host 'A importar praias APA e fontes de camaras. Pode demorar alguns minutos e exige internet.'
        Invoke-Pnpm -CommandArgs @('beaches:import', '--apply')
        Invoke-Pnpm -CommandArgs @('cameras:import', '--apply')
    }
    Write-Host 'Preparacao concluida. O ficheiro .cmd vai iniciar a app. Nas proximas vezes usa Iniciar-BeachFlag.cmd.' -ForegroundColor Green
    Write-Host 'Admin local sem login: http://localhost:3000/admin/cameras/ml-preparation'
} catch {
    Write-Host "Preparacao interrompida: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Consulta docs/COMECAR_WINDOWS.md. Podes repetir a preparacao depois de corrigir o requisito; nao existe reset automatico.'
    exit 1
}
