param(
  [int]$BatchSize = 100,
  [int]$MaxCycles = 1,
  [switch]$RunBuildChecks
)

$ErrorActionPreference = "Stop"
$projectRoot = "D:\IELTS AI PLATFORM"
$summaryPath = "D:\THANH BINH THAI\IELTS DOWNLOAD\latest-copy-summary.json"
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$cycleLog = Join-Path $projectRoot "reports\continuous-audio-dev-cycle-$stamp.log"

function Write-Step {
  param([string]$Message)
  $line = "[$(Get-Date -Format o)] $Message"
  $line | Tee-Object -FilePath $cycleLog -Append
}

function Invoke-Npm {
  param([string]$Command)
  Write-Step "RUN: $Command"
  Push-Location $projectRoot
  try {
    cmd.exe /c $Command 2>&1 | Tee-Object -FilePath $cycleLog -Append
    $exit = $LASTEXITCODE
  } finally {
    Pop-Location
  }
  Write-Step "EXIT $exit: $Command"
  return $exit
}

Write-Step "Starting continuous IELTS Listening audio dev cycle. BatchSize=$BatchSize MaxCycles=$MaxCycles RunBuildChecks=$RunBuildChecks"

$cycle = 0
while ($true) {
  $cycle++
  if ($MaxCycles -gt 0 -and $cycle -gt $MaxCycles) {
    Write-Step "Reached MaxCycles=$MaxCycles. Stopping."
    break
  }

  Write-Step "Cycle $cycle: verifying current Listening audio assets."
  Invoke-Npm "npm.cmd run audio:verify-listening-assets" | Out-Null
  Invoke-Npm "npm.cmd run audio:export-downloads" | Out-Null

  if (-not (Test-Path -LiteralPath $summaryPath)) {
    throw "Export summary not found at $summaryPath"
  }

  $summary = Get-Content -LiteralPath $summaryPath -Raw | ConvertFrom-Json
  Write-Step "Cycle $cycle summary: audio=$($summary.audioCount), verified=$($summary.qaVerifiedAudioCount), needsReview=$($summary.needsReviewAudioCount), next=$($summary.nextRenderQuestionId)"

  if ([int]$summary.needsReviewAudioCount -le 0) {
    Write-Step "All exported Listening audio is QA-verified. No render command needed."
    break
  }

  if ($null -eq $summary.nextRenderStart) {
    throw "Needs-review audio exists, but nextRenderStart is missing."
  }

  $effectiveLimit = if ($null -ne $summary.nextRenderLimit) { [int]$summary.nextRenderLimit } else { $BatchSize }
  $renderCommand = "npm.cmd run audio:render-openai-listening -- --start=$($summary.nextRenderStart) --limit=$effectiveLimit --force --regenerate-transcript --concurrency=2"
  $renderExit = Invoke-Npm $renderCommand
  if ($renderExit -ne 0) {
    throw "Render command failed with exit code $renderExit"
  }

  Invoke-Npm "npm.cmd run audio:verify-listening-assets" | Out-Null
  Invoke-Npm "npm.cmd run questions:verify-completeness" | Out-Null
  Invoke-Npm "npm.cmd run publish:plan-batches" | Out-Null
  Invoke-Npm "npm.cmd run audio:export-downloads" | Out-Null
}

if ($RunBuildChecks) {
  Invoke-Npm "npm.cmd run typecheck" | Out-Null
  Invoke-Npm "npm.cmd run lint" | Out-Null
  Invoke-Npm "npm.cmd run build" | Out-Null
}

Write-Step "Continuous IELTS Listening audio dev cycle finished."
Write-Output "Log: $cycleLog"
