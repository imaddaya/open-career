#requires -Version 5.1
[CmdletBinding()]
param(
    [ValidatePattern('^open-career-frontend:[a-z0-9][a-z0-9._-]*$')]
    [string]$FrontendImage = 'open-career-frontend:local',
    [switch]$PreflightOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$repoRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$compose = @('compose', '--env-file', '.env.auth-integration', '-p', 'open-career-auth-integration',
    '-f', 'infra/compose.yaml', '-f', 'infra/compose.auth-integration.yaml')
$backend = $compose + @('run', '--rm', '--no-deps', '--pull', 'never', '-T', '-e', 'EMAIL_DELIVERY_MODE=file')
$frontend = @('run', '--rm', '--pull=never', '--network', 'none', '--memory', '2g', '--cpus', '2',
    '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--entrypoint', 'sh', $FrontendImage)

function Invoke-DockerCheck {
    param([string]$Name, [string[]]$Arguments)
    Write-Host "`nChecking: $Name"
    & docker @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Name - NOT PASSED. Fix the reported error and rerun; later checks were not run." }
    Write-Host "$Name - PASSED. Acceptable: yes, this check completed successfully."
}

function Assert-FrontendSource {
    $configNames = @('package.json', 'package-lock.json', 'tsconfig.json', 'next-env.d.ts',
        'next.config.ts', 'postcss.config.mjs', 'eslint.config.mjs', 'vitest.config.ts')
    $paths = @($configNames | ForEach-Object { 'frontend/' + $_ })
    $paths += @(& git -c core.quotepath=false ls-files --cached --others --exclude-standard -- frontend/app frontend/lib frontend/tests)
    if ($LASTEXITCODE -ne 0) { throw 'Cannot inventory frontend source with Git.' }
    $manifest = @()
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        foreach ($path in @($paths | Sort-Object -Unique)) {
            $content = [IO.File]::ReadAllText((Join-Path $repoRoot $path)).Replace("`r`n", "`n")
            $hash = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($content))).Replace('-', '').ToLowerInvariant()
            $manifest += @{ path = $path.Substring('frontend/'.Length); hash = $hash }
        }
    } finally { $sha.Dispose() }
    $checker = @'
const fs = require('fs'), crypto = require('crypto');
const manifest = JSON.parse(fs.readFileSync(0, 'utf8'));
const failures = [];
const expected = new Set(manifest.map(item => item.path));
function checkInventory(folder) {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const path = folder + '/' + entry.name;
    if (entry.isDirectory()) checkInventory(path);
    else if (!expected.has(path)) failures.push('extra file: ' + path);
  }
}
for (const folder of ['app', 'lib', 'tests']) checkInventory(folder);
for (const item of manifest) {
  try {
    const text = fs.readFileSync(item.path, 'utf8').replace(/\r\n/g, '\n');
    const actual = crypto.createHash('sha256').update(text).digest('hex');
    if (actual !== item.hash) failures.push(item.path);
  } catch { failures.push(item.path); }
}
if (process.versions.node !== JSON.parse(fs.readFileSync('package.json', 'utf8')).engines.node) failures.push('Node version');
if (failures.length) {
  console.error('Frontend image is outdated or incomplete: ' + failures.join(', '));
  process.exit(1);
}
console.log('Frontend image/source and Node version match (' + manifest.length + ' files).');
'@
    ConvertTo-Json -InputObject @($manifest) -Compress | & docker run --rm --pull=never -i --network none --memory 256m --cpus 1 --cap-drop ALL --security-opt no-new-privileges --entrypoint node $FrontendImage -e $checker
    if ($LASTEXITCODE -ne 0) { throw 'Frontend source guard - NOT PASSED. Rebuild/review the project image before testing; no dependencies were downloaded.' }
    Write-Host 'Frontend source guard - PASSED. Acceptable: yes, tests will use the current application/configuration source.'
}

function Get-LocalResponse {
    param([string]$Uri, [int]$ExpectedStatus)
    try {
        $response = Invoke-WebRequest -UseBasicParsing -Uri $Uri -TimeoutSec 15
        $status = [int]$response.StatusCode
    } catch {
        $responseProperty = $_.Exception.PSObject.Properties['Response']
        if ($null -eq $responseProperty -or $null -eq $responseProperty.Value) { throw "Preview check - NOT PASSED. Cannot reach $Uri; start only the documented Open Career preview services." }
        $status = [int]$responseProperty.Value.StatusCode
        $response = $null
    }
    if ($status -ne $ExpectedStatus) { throw "Preview check - NOT PASSED. Expected HTTP $ExpectedStatus from $Uri; received $status." }
    return $response
}

Push-Location -LiteralPath $repoRoot
try {
    foreach ($command in @('git', 'docker')) { $null = Get-Command $command -ErrorAction Stop }
    foreach ($path in @('.env.auth-integration', 'backend/manage.py', 'infra/compose.auth-integration.yaml')) {
        if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Required project setup missing: $path. See docs/local-checks.md; nothing was installed or started." }
    }
    $null = & docker version --format '{{.Server.Version}}'
    if ($LASTEXITCODE -ne 0) { throw 'Docker engine is unavailable. Start the existing Docker Desktop installation.' }
    foreach ($image in @('open-career-auth-integration-backend', $FrontendImage)) {
        $null = & docker image inspect --format '{{.Id}}' $image
        if ($LASTEXITCODE -ne 0) { throw "Required local project image missing: $image. This script does not pull or build images." }
    }
    $running = @(& docker @compose ps --status running --services)
    if ($LASTEXITCODE -ne 0 -or $running -notcontains 'db') { throw 'The Open Career integration database is not running. Start it using the documented project command.' }
    Write-Host 'Environment preflight - PASSED. Existing project images/database found; no services or downloads started.'
    Assert-FrontendSource

    if ($PreflightOnly) {
        Write-Host 'Backend/frontend suites, builds and live HTTP checks - NOT RUN. Acceptable for requested preflight only; this is not a full verification result.'
        exit 0
    }

    $dbGuard = @'
import django
django.setup()
from django.conf import settings
assert settings.DATABASES['default']['NAME'] == 'open_career_auth_integration', 'Unexpected database; stopped'
assert settings.DATABASES['default']['HOST'] == 'db', 'Unexpected database host; stopped'
assert settings.EMAIL_DELIVERY_MODE == 'file', 'External email must be disabled for checks'
print('Disposable tests target the Open Career integration database; email mode is file.')
'@
    Invoke-DockerCheck 'Backend test environment' ($backend + @('backend', 'python', '-c', $dbGuard))
    Invoke-DockerCheck 'Django system checks' ($backend + @('backend', 'python', 'manage.py', 'check'))
    Invoke-DockerCheck 'Migration consistency' ($backend + @('backend', 'python', 'manage.py', 'makemigrations', '--check', '--dry-run'))
    Invoke-DockerCheck 'Backend dependency consistency' ($backend + @('backend', 'python', '-m', 'pip', '--no-cache-dir', 'check'))
    Invoke-DockerCheck 'Backend integration-settings tests' ($backend + @('backend', 'python', 'manage.py', 'test', '--verbosity', '1', '--noinput'))
    Invoke-DockerCheck 'Backend original-settings tests' ($backend + @('-e', 'DJANGO_SETTINGS_MODULE=config.settings', 'backend', 'python', 'manage.py', 'test', '--verbosity', '1', '--noinput'))
    Invoke-DockerCheck 'Frontend tests' ($frontend + @('-c', 'npm test'))
    Invoke-DockerCheck 'Frontend types' ($frontend + @('-c', 'npm run typecheck'))
    Invoke-DockerCheck 'Frontend lint' ($frontend + @('-c', 'npm run lint'))
    Invoke-DockerCheck 'Frontend production build' ($frontend + @('-c', 'npm run build'))
    Invoke-DockerCheck 'Frontend integration production build' ($frontend + @('-c', 'OPEN_CAREER_API_ORIGIN=http://backend:8000 npm run build'))

    $site = Get-LocalResponse 'http://127.0.0.1:3100/' 200
    $ready = Get-LocalResponse 'http://127.0.0.1:8100/api/health/ready/' 200
    if (($ready.Content | ConvertFrom-Json).status -ne 'ready') { throw 'Backend readiness body did not report ready.' }
    $csrf = Get-LocalResponse 'http://127.0.0.1:3100/api/v1/auth/csrf/' 200
    if (-not ($csrf.Content | ConvertFrom-Json).csrfToken -or $csrf.Headers['Cache-Control'] -notmatch 'no-store') { throw 'Forwarded CSRF bootstrap/cache behavior failed.' }
    $null = Get-LocalResponse 'http://127.0.0.1:3100/api/v1/accounts/me/' 403
    Write-Host 'Live preview/forwarding/anonymous privacy - PASSED. Acceptable: HTTP 200/ready/CSRF and intentional signed-out HTTP 403.'
    Write-Host 'Local verification - PASSED. Current local checks succeeded; this is not proof of production readiness, load capacity or real-mail password-reset acceptance.'
    exit 0
} catch {
    Write-Host ("Local verification - NOT PASSED. " + $_.Exception.Message)
    Write-Host 'Remaining checks - NOT RUN. Fix the reported issue before treating full verification as complete.'
    exit 1
} finally { Pop-Location }
