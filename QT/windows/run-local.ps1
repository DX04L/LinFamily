# Runs under the same signed-in Windows user who installed the task.
param([switch]$RunNow)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$state = Join-Path $root 'state'
$log = Join-Path $state 'runner.log'
$marker = Join-Path $state 'last-success.txt'
$day = [DateTime]::UtcNow.AddHours(8)
$date = $day.ToString('yyyy-MM-dd')
function Write-Status([string]$message) {
    if ((Test-Path $log) -and (Get-Item $log).Length -gt 1048576) {
        Move-Item $log "$log.1" -Force
    }
    Add-Content -LiteralPath $log -Value ("{0:o} {1}" -f [DateTime]::UtcNow,$message) -Encoding UTF8
}
function Read-Secret([string]$path) {
    $secret = (Get-Content -LiteralPath $path -Raw).Trim() | ConvertTo-SecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
$mutex = New-Object System.Threading.Mutex($false,'Local\CLC-QT-LocalRunner-v1')
$held = $false
$code = 1
try {
    try { $held = $mutex.WaitOne(0) }
    catch [System.Threading.AbandonedMutexException] { $held = $true }
    if (-not $held) { exit 75 }
    if (-not $RunNow) {
        if ($day.TimeOfDay -lt [TimeSpan]::FromMinutes(67)) { exit 0 }
        if ((Test-Path $marker) -and (Get-Content $marker -Raw).Trim() -eq $date) { exit 0 }
    }
    Write-Status "start $date"
    $env:QT_FIREBASE_PROJECT = 'linfamily-31cb6'
    $env:QT_PREFETCH_TOMORROW = 'false'
    $env:PYTHONUTF8 = '1'
    $env:GEMINI_API_KEY = Read-Secret (Join-Path $state 'gemini.dpapi')
    $firebase = Join-Path $state 'firebase.dpapi'
    Remove-Item Env:FIREBASE_SERVICE_ACCOUNT -ErrorAction SilentlyContinue
    if (Test-Path $firebase) { $env:FIREBASE_SERVICE_ACCOUNT = Read-Secret $firebase }
    # Capture only structured output from the trusted runner. Never persist arbitrary stderr.
    $ErrorActionPreference = 'Continue'
    & (Join-Path $root '.venv\Scripts\python.exe') (Join-Path $root 'scripts\run_automation.py') 2>$null |
        ForEach-Object {
            try {
                $obj = $_ | ConvertFrom-Json -ErrorAction Stop
                if ($obj.engine -eq 'automation-v0.1' -and $obj.event -in @('step_start','step_end','job_end','job_skipped')) {
                    Write-Status ($_ -replace '[\r\n]','')
                }
            } catch {}
        }
    $code = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($code -eq 0) { Set-Content -LiteralPath $marker -Value $date -Encoding ASCII }
    Write-Status "exit $code"
} catch {
    # Exception text may contain credential material.
    Write-Status 'runner_setup_or_runtime_failure'
    $code = 1
} finally {
    Remove-Item Env:GEMINI_API_KEY,Env:FIREBASE_SERVICE_ACCOUNT -ErrorAction SilentlyContinue
    if ($held) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
exit $code
