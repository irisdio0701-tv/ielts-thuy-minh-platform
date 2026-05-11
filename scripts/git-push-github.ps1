param(
  [Parameter(Mandatory = $true)]
  [string]$RepoUrl,

  [string]$RemoteName = "github",
  [string]$Branch = "codex/ielts-thuy-minh-baseline"
)

$ErrorActionPreference = "Stop"

function Find-Git {
  $git = Get-Command git -ErrorAction SilentlyContinue
  if ($git) {
    return $git.Source
  }

  $commonPaths = @(
    "D:\Git\cmd\git.exe",
    "D:\Git\bin\git.exe",
    "C:\Program Files\Git\cmd\git.exe",
    "C:\Program Files\Git\bin\git.exe"
  )

  foreach ($path in $commonPaths) {
    if (Test-Path -LiteralPath $path) {
      return $path
    }
  }

  throw "Git was not found. Install Git for Windows and restart PowerShell."
}

$gitExe = Find-Git

Write-Host "Using Git: $gitExe"
Write-Host "Target repository: $RepoUrl"
Write-Host "Branch: $Branch"

& $gitExe status --short
if ($LASTEXITCODE -ne 0) {
  throw "Not a Git repository or Git status failed."
}

$existingRemote = (& $gitExe remote) | Where-Object { $_ -eq $RemoteName }
if ($existingRemote) {
  & $gitExe remote set-url $RemoteName $RepoUrl
} else {
  & $gitExe remote add $RemoteName $RepoUrl
}

& $gitExe push -u $RemoteName $Branch
if ($LASTEXITCODE -ne 0) {
  throw "Push failed. Check repository URL and GitHub authentication."
}

& $gitExe push $RemoteName --tags
if ($LASTEXITCODE -ne 0) {
  throw "Tag push failed. Branch push succeeded, but tags need retry."
}

Write-Host "GitHub push completed successfully."
