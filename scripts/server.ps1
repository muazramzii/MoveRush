<#
.SYNOPSIS
Local backend helper.
.EXAMPLE
powershell -ExecutionPolicy Bypass -File scripts/server.ps1 up
#>
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [ValidateSet('init', 'up', 'down', 'status', 'logs', 'smoke', 'backup', 'restore')]
    [string]$Command,
    [Parameter(Position = 1, ValueFromRemainingArguments = $true)]
    [string[]]$Rest = @()
)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

function New-Secret {
    $bytes = New-Object byte[] 32
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    return -join ($bytes | ForEach-Object { $_.ToString('x2') })
}

function Invoke-Compose {
    & docker compose @args
    if ($LASTEXITCODE -ne 0) { throw "docker compose $($args[0]) failed with exit code $LASTEXITCODE." }
}

switch ($Command) {
    'init' {
        if (Test-Path .env) { Write-Output '.env already exists and was left alone.'; break }
        $lines = Get-Content .env.example | ForEach-Object {
            switch ($_) {
                'MOVERUSH_DB_PASSWORD=' { "MOVERUSH_DB_PASSWORD=$(New-Secret)" }
                'MOVERUSH_JWT_KEYS=' { "MOVERUSH_JWT_KEYS=k1:$(New-Secret)" }
                default { $_ }
            }
        }
        # Without a byte order mark: Compose would read it as part of the first name.
        [System.IO.File]::WriteAllLines((Join-Path (Get-Location) '.env'), [string[]]$lines)
        Write-Output 'Created .env with random secrets.'
    }
    'up' { Invoke-Compose up -d --build --wait }
    'down' { Invoke-Compose down }
    'status' { Invoke-Compose ps }
    'logs' { Invoke-Compose logs --tail 100 api migrate }
    'smoke' {
        Get-Content -Raw scripts/smoke.py | & docker compose exec -T api python - @Rest
        exit $LASTEXITCODE
    }
    'backup' {
        # The dump is binary, so it is written inside the container and copied out: a PowerShell
        # pipe would change the bytes.
        New-Item -ItemType Directory -Force backups | Out-Null
        $file = "backups/moverush-$((Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')).dump"
        Invoke-Compose exec -T db pg_dump -U moverush -d moverush -Fc -f /tmp/moverush.dump
        Invoke-Compose cp db:/tmp/moverush.dump $file
        Invoke-Compose exec -T db rm /tmp/moverush.dump
        Write-Output $file
    }
    'restore' {
        if ($Rest.Count -ne 1 -or -not (Test-Path $Rest[0])) { throw 'Give the backup file to restore.' }
        Invoke-Compose cp $Rest[0] db:/tmp/moverush.dump
        try {
            # Refuse an unreadable file before anything stops. The load runs in one transaction, so
            # after a failure the old data is still there and the API can come back.
            Invoke-Compose exec -T db pg_restore --list -f /dev/null /tmp/moverush.dump
            Invoke-Compose stop api
            Invoke-Compose exec -T db pg_restore -U moverush -d moverush --clean --if-exists --single-transaction /tmp/moverush.dump
        }
        finally {
            & docker compose exec -T db rm -f /tmp/moverush.dump
            & docker compose up -d --wait
        }
    }
}
