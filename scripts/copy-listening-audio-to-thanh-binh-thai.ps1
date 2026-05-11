param(
  [string]$DestinationRoot = "D:\THANH BINH THAI\IELTS DOWNLOAD"
)

$ErrorActionPreference = "Stop"

$sourceAudio = "D:\IELTS AI PLATFORM\public\generated\listening\audio"
$sourceManifest = "D:\IELTS AI PLATFORM\data\question-bank\listening-audio-manifest.json"
$sourceVerification = "D:\IELTS AI PLATFORM\data\question-bank\listening-audio-verification.json"
$sourceReports = "D:\IELTS AI PLATFORM\reports"
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$dest = Join-Path $DestinationRoot $stamp

function Get-JsonPropertyValue {
  param(
    [Parameter(Mandatory = $false)]$Object,
    [Parameter(Mandatory = $true)][string]$Name,
    [Parameter(Mandatory = $false)]$Default = $null
  )
  if ($null -eq $Object) { return $Default }
  $prop = $Object.PSObject.Properties[$Name]
  if ($null -eq $prop) { return $Default }
  return $prop.Value
}

function Get-QuestionRenderStart {
  param([Parameter(Mandatory = $true)][string]$QuestionId)
  if ($QuestionId -match "_(\d+)$") {
    $n = [int]$Matches[1]
    if ($n -ge 300001) { return ($n - 300001) }
    if ($n -ge 1) { return ($n - 1) }
  }
  return $null
}

New-Item -ItemType Directory -Force -Path $DestinationRoot | Out-Null
New-Item -ItemType Directory -Force -Path $dest | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $dest "audio\all") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $dest "audio\qa-verified") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $dest "audio\needs-review") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $dest "reports") | Out-Null

if (Test-Path -LiteralPath $sourceAudio) {
  Copy-Item -Path (Join-Path $sourceAudio "*") -Destination (Join-Path $dest "audio\all") -Recurse -Force
}
if (Test-Path -LiteralPath $sourceManifest) {
  Copy-Item -LiteralPath $sourceManifest -Destination (Join-Path $dest "listening-audio-manifest.json") -Force
}
if (Test-Path -LiteralPath $sourceVerification) {
  Copy-Item -LiteralPath $sourceVerification -Destination (Join-Path $dest "listening-audio-verification.json") -Force
}

Get-ChildItem -LiteralPath $sourceReports -Filter "listening-audio-render-report-*.json" -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending |
  Select-Object -First 20 |
  Copy-Item -Destination (Join-Path $dest "reports") -Force
Get-ChildItem -LiteralPath $sourceReports -Filter "listening-audio-qa-report-*.json" -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending |
  Select-Object -First 20 |
  Copy-Item -Destination (Join-Path $dest "reports") -Force

$manifest = @{}
if (Test-Path -LiteralPath $sourceManifest) {
  $manifest = Get-Content -LiteralPath $sourceManifest -Raw | ConvertFrom-Json
}

$verificationItems = $null
if (Test-Path -LiteralPath $sourceVerification) {
  $verification = Get-Content -LiteralPath $sourceVerification -Raw | ConvertFrom-Json
  $verificationItems = Get-JsonPropertyValue -Object $verification -Name "items"
}

$indexRows = New-Object System.Collections.Generic.List[object]
foreach ($entry in $manifest.PSObject.Properties) {
  $questionId = [string]$entry.Name
  $value = $entry.Value
  $status = "NEEDS_REVIEW"
  $verificationItem = Get-JsonPropertyValue -Object $verificationItems -Name $questionId
  $verifiedStatus = Get-JsonPropertyValue -Object $verificationItem -Name "status"
  if ($verifiedStatus) {
    $status = [string]$verifiedStatus
  }

  $audioPath = [string](Get-JsonPropertyValue -Object $value -Name "audioPath")
  $fileName = Split-Path $audioPath -Leaf
  $sourceFile = Join-Path $sourceAudio $fileName
  if (Test-Path -LiteralPath $sourceFile) {
    if ($status -eq "AUTOMATED_QA_VERIFIED") {
      Copy-Item -LiteralPath $sourceFile -Destination (Join-Path $dest "audio\qa-verified\$fileName") -Force
    } else {
      Copy-Item -LiteralPath $sourceFile -Destination (Join-Path $dest "audio\needs-review\$fileName") -Force
    }
  }

  $transcript = [string](Get-JsonPropertyValue -Object $value -Name "transcript" -Default "")
  $wordCount = if ($transcript.Trim().Length -gt 0) { ($transcript -split "\s+" | Where-Object { $_ }).Count } else { 0 }
  $indexRows.Add([pscustomobject]@{
    questionId = $questionId
    status = $status
    fileName = $fileName
    sourceAudioPath = $audioPath
    transcriptWordCount = $wordCount
    durationSeconds = Get-JsonPropertyValue -Object $value -Name "durationSeconds"
    checksum = Get-JsonPropertyValue -Object $value -Name "checksum"
    renderedAt = Get-JsonPropertyValue -Object $value -Name "renderedAt"
  }) | Out-Null
}

$indexCsv = Join-Path $dest "ielts-audio-download-index.csv"
$indexJson = Join-Path $dest "ielts-audio-download-index.json"
$indexRows | Sort-Object questionId | Export-Csv -LiteralPath $indexCsv -NoTypeInformation -Encoding UTF8
$indexRows | Sort-Object questionId | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $indexJson -Encoding UTF8

$nextNeedsReview = $indexRows |
  Where-Object { $_.status -ne "AUTOMATED_QA_VERIFIED" } |
  Sort-Object questionId |
  Select-Object -First 1
$nextRenderQuestionId = if ($nextNeedsReview) { [string]$nextNeedsReview.questionId } else { "" }
$nextRenderStart = if ($nextRenderQuestionId) { Get-QuestionRenderStart -QuestionId $nextRenderQuestionId } else { $null }
$verifiedCountForLimit = (
  $indexRows |
    Where-Object { $_.status -eq "AUTOMATED_QA_VERIFIED" } |
    Measure-Object
).Count
$repairThreshold = [Math]::Max(0, $verifiedCountForLimit - 1)
$nextRenderLimit = if ($null -ne $nextRenderStart -and $nextRenderStart -lt $repairThreshold) { 1 } else { 100 }
$nextRenderCommand = if ($null -ne $nextRenderStart) {
  "npm.cmd run audio:render-openai-listening -- --start=$nextRenderStart --limit=$nextRenderLimit --force --regenerate-transcript --concurrency=2"
} else {
  "No needs-review audio remains in the latest index."
}

$handoff = @"
# Tao code tai IELTS audio

This folder is the IELTS TRANG ANH audio download handoff for a future Codex chat named: Tao code tai IELTS audio.

Source project: D:\IELTS AI PLATFORM
Website page: http://localhost:3001/admin/listening-audio/downloads
Exported at: $(Get-Date -Format o)

Folders:
- audio/all: every currently available local Listening MP3.
- audio/qa-verified: audio that passed automated content-quality QA.
- audio/needs-review: audio preserved but blocked until re-rendered or reviewed.
- reports: recent render and QA reports.

Important production rule:
- Do not delete any audio.
- Do not publish needs-review audio to students as real IELTS Listening audio.
- Continue rendering with OpenAI TTS until the needs-review count reaches zero.

Next commands:
- npm.cmd run audio:verify-listening-assets
- $nextRenderCommand
- npm.cmd run audio:export-downloads
"@
$handoffPath = Join-Path $dest "TAO_CODE_TAI_IELTS_AUDIO_HANDOFF.md"
$handoff | Set-Content -LiteralPath $handoffPath -Encoding UTF8
Copy-Item -LiteralPath $handoffPath -Destination (Join-Path $DestinationRoot "TAO_CODE_TAI_IELTS_AUDIO_HANDOFF.md") -Force

$audioCount = if (Test-Path -LiteralPath (Join-Path $dest "audio\all")) {
  (Get-ChildItem -LiteralPath (Join-Path $dest "audio\all") -File -Filter *.mp3 -ErrorAction SilentlyContinue | Measure-Object).Count
} else { 0 }
$verifiedCount = if (Test-Path -LiteralPath (Join-Path $dest "audio\qa-verified")) {
  (Get-ChildItem -LiteralPath (Join-Path $dest "audio\qa-verified") -File -Filter *.mp3 -ErrorAction SilentlyContinue | Measure-Object).Count
} else { 0 }
$needsReviewCount = if (Test-Path -LiteralPath (Join-Path $dest "audio\needs-review")) {
  (Get-ChildItem -LiteralPath (Join-Path $dest "audio\needs-review") -File -Filter *.mp3 -ErrorAction SilentlyContinue | Measure-Object).Count
} else { 0 }

$summary = [ordered]@{
  copiedAt = (Get-Date).ToString("o")
  destination = $dest
  audioCount = $audioCount
  qaVerifiedAudioCount = $verifiedCount
  needsReviewAudioCount = $needsReviewCount
  manifestCopied = (Test-Path -LiteralPath (Join-Path $dest "listening-audio-manifest.json"))
  verificationCopied = (Test-Path -LiteralPath (Join-Path $dest "listening-audio-verification.json"))
  indexCsv = $indexCsv
  indexJson = $indexJson
  handoff = $handoffPath
  nextRenderQuestionId = $nextRenderQuestionId
  nextRenderStart = $nextRenderStart
  nextRenderLimit = $nextRenderLimit
  nextRenderCommand = $nextRenderCommand
}

$summary | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $dest "copy-summary.json") -Encoding UTF8
$summary | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $DestinationRoot "latest-copy-summary.json") -Encoding UTF8
$summary | ConvertTo-Json -Depth 5
