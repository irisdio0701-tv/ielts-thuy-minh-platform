$ErrorActionPreference = "Continue"
Set-Location "D:\IELTS AI PLATFORM"
$logDir = "D:\IELTS AI PLATFORM\reports"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$logPath = Join-Path $logDir "openai-listening-audio-full-run-$stamp.log"
$statusPath = Join-Path $logDir "openai-listening-audio-full-run-status.json"
$status = [ordered]@{ startedAt = (Get-Date).ToString("o"); status = "running"; logPath = $logPath }
$status | ConvertTo-Json | Set-Content -LiteralPath $statusPath -Encoding UTF8
try {
  "Starting full OpenAI Listening audio render at $(Get-Date -Format o)" | Tee-Object -FilePath $logPath -Append
  npm.cmd run audio:render-openai-listening:all 2>&1 | Tee-Object -FilePath $logPath -Append
  $renderExit = $LASTEXITCODE
  "Render exit code: $renderExit" | Tee-Object -FilePath $logPath -Append
  npm.cmd run audio:render-openai-listening:copy 2>&1 | Tee-Object -FilePath $logPath -Append
  $copyExit = $LASTEXITCODE
  "Copy exit code: $copyExit" | Tee-Object -FilePath $logPath -Append
  $finalStatus = if ($renderExit -eq 0 -and $copyExit -eq 0) { "completed" } else { "completed_with_errors" }
  [ordered]@{ startedAt = $status.startedAt; finishedAt = (Get-Date).ToString("o"); status = $finalStatus; renderExitCode = $renderExit; copyExitCode = $copyExit; logPath = $logPath } | ConvertTo-Json | Set-Content -LiteralPath $statusPath -Encoding UTF8
} catch {
  $_ | Out-String | Tee-Object -FilePath $logPath -Append
  [ordered]@{ startedAt = $status.startedAt; finishedAt = (Get-Date).ToString("o"); status = "failed"; error = $_.Exception.Message; logPath = $logPath } | ConvertTo-Json | Set-Content -LiteralPath $statusPath -Encoding UTF8
}
