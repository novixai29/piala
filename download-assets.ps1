$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$base = 'https://piala.me/'
$files = @(
    'assets/elements/espresso.webp',
    'assets/elements/hotchoc.webp',
    'assets/elements/icedtea.webp',
    'assets/elements/matcha.webp',
    'assets/elements/mocktail.webp',
    'assets/elements/teapot.webp',
    'assets/elements/v60.webp',
    'assets/icon.svg',
    'assets/logo.svg',
    'assets/pour.webp',
    'assets/selvedge.webp',
    'assets/weave-poster.jpg',
    'assets/weave.jpg',
    'fonts/aref-ruqaa-700-arabic.woff2',
    'fonts/tajawal-400-arabic.woff2',
    'fonts/tajawal-500-arabic.woff2',
    'fonts/tajawal-700-arabic.woff2',
    'fonts/v12-Iura6YBj_oCad4k1nzGBC5xLhLE.woff2',
    'fonts/v12-Iurf6YBj_oCad4k1l4qkHrFpiZtK6Gw.woff2',
    'fonts/v12-Iurf6YBj_oCad4k1l8KiHrFpiZtK6Gw.woff2',
    'fonts/v20-92zatBhPNqw73oDd4jQmfxIC7w.woff2',
    'fonts/v20-92zatBhPNqw73oTd4jQmfxI.woff2',
    'fonts/v20-92zatBhPNqw73ord4jQmfxIC7w.woff2',
    'fonts/v26-WwkYxPW1E165rajQKDulKDwNQNUY2f34Fdg.woff2',
    'fonts/v26-WwkYxPW1E165rajQKDulKDwNQNsY2f34Fdj3cQ.woff2'
)
$failed = @()
foreach ($file in $files) {
    $dest = Join-Path $PSScriptRoot $file
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dest) | Out-Null
    try {
        Invoke-WebRequest -Uri ($base + $file) -OutFile ($dest + '.tmp') -UseBasicParsing
        Move-Item -Force -LiteralPath ($dest + '.tmp') -Destination $dest
        Write-Host "OK: $file"
    } catch {
        $failed += $file
        Write-Warning "Failed: $file"
    }
}
if ($failed.Count) { Write-Warning ('Missing files: ' + ($failed -join ', ')) } else { Write-Host 'All requested files downloaded.' }
