# GitHub publish next steps

This project already has a safe local Git baseline.

Current local branch:

```text
codex/ielts-thuy-minh-baseline
```

Current baseline tag:

```text
baseline-2026-05-11
```

Local bare remote backup:

```text
D:\IELTS AI PLATFORM.git
```

Bundle backup:

```text
D:\IELTS AI PLATFORM\backups\git\ielts-thuy-minh-baseline-2026-05-11.bundle
```

## What to do on GitHub

1. Create a new empty private repository on GitHub.
2. Do not add README, .gitignore, or license on GitHub.
3. Copy the repository URL.

Recommended repository name:

```text
ielts-thuy-minh-platform
```

## Push command

From this project folder, run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\git-push-github.ps1 -RepoUrl "https://github.com/YOUR_ACCOUNT/ielts-thuy-minh-platform.git"
```

If SSH is configured, this also works:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\git-push-github.ps1 -RepoUrl "git@github.com:YOUR_ACCOUNT/ielts-thuy-minh-platform.git"
```

## Safety notes

- `.env` is ignored and must not be committed.
- Local databases are ignored.
- Generated audio, imported packs, build output, and large generated datasets are ignored.
- The committed project keeps the IELTS disclaimer:

```text
IELTS-style academic practice material. Not an official IELTS test.
```
