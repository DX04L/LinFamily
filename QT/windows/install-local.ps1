# Windows PowerShell 5.1+, Python 3.11+. Run as the normal daily Windows user.
# Install only by default; -Activate explicitly registers the schedule after cutover.
param([switch]$Activate)
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'CLC\Automation\QT'
$state = Join-Path $root 'state'
$task = 'CLC-Daily-QT'
if ((Get-TimeZone).Id -ne 'Taipei Standard Time') { throw 'Set Windows time zone to Taipei first.' }
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
if ($Activate) {
    if (-not (Test-Path (Join-Path $root '.venv\Scripts\python.exe')) -or
        -not (Test-Path (Join-Path $state 'gemini.dpapi'))) { throw 'Install first.' }
    if (Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue) { throw 'Task already exists. Inspect it in Task Scheduler.' }
    if ((Read-Host 'Confirm GitHub QT schedule is disabled and no legacy job is running. Type ACTIVATE') -cne 'ACTIVATE') { throw 'Cutover not confirmed.' }
    $ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $script = Join-Path $root 'run-local.ps1'
    $action = New-ScheduledTaskAction -Execute $ps -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -File "{0}"' -f $script) -WorkingDirectory $root
    $triggers = @(1..23 | ForEach-Object { New-ScheduledTaskTrigger -Daily -At ([DateTime]::Today.AddHours($_).AddMinutes(7)) })
    $triggers += New-ScheduledTaskTrigger -AtLogOn -User $user
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 35) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
    $principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
    Register-ScheduledTask -TaskName $task -Action $action -Trigger $triggers -Settings $settings -Principal $principal -Description 'Local-first Daily QT; successful days skip; no GitHub Actions runtime.' | Out-Null
    Write-Host "Registered $task. Use Start-ScheduledTask -TaskName $task for a test."
    exit 0
}
if (Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue) { throw 'Pause and remove the old task before reinstalling.' }
$source = Split-Path $PSScriptRoot -Parent
New-Item -ItemType Directory -Force -Path $state,(Join-Path $root 'scripts') | Out-Null
foreach ($file in @('daily_qt.py','run_automation.py','automation_runner.py')) {
    Copy-Item -LiteralPath (Join-Path $source "scripts\$file") -Destination (Join-Path $root "scripts\$file") -Force
}
Copy-Item -LiteralPath (Join-Path $source 'requirements-runner.txt') -Destination $root -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'run-local.ps1') -Destination $root -Force
$python = Get-Command py -ErrorAction SilentlyContinue
if (-not $python) { throw 'Install Python 3.11+ with Windows Python launcher (py) first.' }
& py -3 -m venv (Join-Path $root '.venv')
if ($LASTEXITCODE -ne 0) { throw 'Virtual environment creation failed.' }
& (Join-Path $root '.venv\Scripts\python.exe') -m pip install -r (Join-Path $root 'requirements-runner.txt')
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
if (-not (Test-Path (Join-Path $state 'gemini.dpapi'))) {
    $key = Read-Host 'Gemini API key (hidden input)' -AsSecureString
    if ($key.Length -eq 0) { throw 'Gemini key required.' }
    $key | ConvertFrom-SecureString | Set-Content -LiteralPath (Join-Path $state 'gemini.dpapi') -Encoding ASCII
}
if (-not (Test-Path (Join-Path $state 'firebase.dpapi'))) {
    $path = Read-Host 'Existing dedicated Firebase service account JSON path, or blank for authorized ADC'
    if ($path.Trim()) {
        $raw = Get-Content -LiteralPath $path.Trim('"') -Raw
        $identity = $raw | ConvertFrom-Json
        if ($identity.type -ne 'service_account' -or $identity.project_id -ne 'linfamily-31cb6') { throw 'Unexpected credential type/project.' }
        ConvertTo-SecureString $raw -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath (Join-Path $state 'firebase.dpapi') -Encoding ASCII
        Remove-Variable raw,identity
    }
}
Write-Host "Installed in $root. No task registered; no Firestore writes performed."
Write-Host 'Before running: disable the legacy workflow and confirm no old execution is in flight.'
Write-Host ('Manual recovery: powershell.exe -NoProfile -File "{0}" -RunNow' -f (Join-Path $root 'run-local.ps1'))
