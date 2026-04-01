param(
  [string]$ApiBaseUrl = "http://localhost:3000",
  [int]$TimeoutSeconds = 60
)

$ErrorActionPreference = "Stop"

$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
$healthOk = $false

while ((Get-Date) -lt $deadline) {
  try {
    $health = Invoke-RestMethod -Uri "$ApiBaseUrl/health" -Method Get
    if ($health.status -eq "ok") {
      $healthOk = $true
      break
    }
  } catch {
  }

  Start-Sleep -Seconds 2
}

if (-not $healthOk) {
  throw "Healthcheck failed for $ApiBaseUrl/health"
}

$callbackBody = @{
  code = "test_release_smoke"
} | ConvertTo-Json -Compress

$authResponse = Invoke-RestMethod `
  -Uri "$ApiBaseUrl/api/auth/github/callback" `
  -Method Post `
  -ContentType "application/json" `
  -Body $callbackBody

if (-not $authResponse.token) {
  throw "Smoke-check failed: auth callback did not return a token"
}

$meResponse = Invoke-RestMethod `
  -Uri "$ApiBaseUrl/api/auth/me" `
  -Method Get `
  -Headers @{
    Authorization = "Bearer $($authResponse.token)"
  }

if (-not $meResponse.user -or -not $meResponse.user.id) {
  throw "Smoke-check failed: /api/auth/me did not return a user"
}

Write-Host "Smoke-check ok for $ApiBaseUrl"
