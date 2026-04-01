param(
  [string]$PrevTag = "",
  [int]$BackendPort = 3000,
  [string]$ApiBaseUrl = "",
  [switch]$SkipSmokeCheck
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptDir
$statePath = Join-Path $scriptDir "release-state.json"

if ([string]::IsNullOrWhiteSpace($ApiBaseUrl)) {
  $ApiBaseUrl = "http://localhost:$BackendPort"
}

$state = @{
  current = $null
  previous = $null
}

if (Test-Path $statePath) {
  $loadedState = Get-Content $statePath -Raw | ConvertFrom-Json
  $state.current = $loadedState.current
  $state.previous = $loadedState.previous
}

if ([string]::IsNullOrWhiteSpace($PrevTag)) {
  $PrevTag = $state.previous
}

if ([string]::IsNullOrWhiteSpace($PrevTag)) {
  throw "No previous release tag found. Pass -PrevTag explicitly or run a successful release first."
}

$backendImage = "quiz-backend:$PrevTag"
$env:BACKEND_IMAGE = $backendImage
$env:BACKEND_PORT = "$BackendPort"

Push-Location $projectRoot

try {
  docker image inspect $backendImage | Out-Null
  docker compose down
  docker compose up -d --force-recreate

  if (-not $SkipSmokeCheck) {
    & (Join-Path $scriptDir "healthcheck.ps1") -ApiBaseUrl $ApiBaseUrl
  }

  $nextState = @{
    current = $PrevTag
    previous = $state.current
    updatedAt = (Get-Date).ToString("o")
  }

  $nextState | ConvertTo-Json | Set-Content $statePath
  Write-Host "Rollback ok: $PrevTag"
} catch {
  Write-Host "Rollback failed. Backend logs:" -ForegroundColor Red
  docker compose logs --no-color backend
  throw
} finally {
  Pop-Location
}
