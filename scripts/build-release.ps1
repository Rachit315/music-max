# Builds the store bundle (.aab) and an installable app (.apk) into the release folder.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$env:NODE_ENV = 'production'; $env:CI = '1'
$version = (Get-Content app.json -Raw | ConvertFrom-Json).expo.version
npm.cmd run check; if ($LASTEXITCODE) { exit 1 }
# A build tool left running from last time keeps files locked, and the next step replaces them.
if (Test-Path android\gradlew.bat) { Push-Location android; .\gradlew.bat --stop | Out-Null; Pop-Location }
npx.cmd expo prebuild --platform android --no-install; if ($LASTEXITCODE) { exit 1 }
Push-Location android
.\gradlew.bat :music-session:lintRelease :app:bundleRelease :app:assembleRelease --console=plain; $code = $LASTEXITCODE
Pop-Location
if ($code) { exit $code }
New-Item -ItemType Directory -Force release | Out-Null
Copy-Item android\app\build\outputs\bundle\release\app-release.aab "release\MusicMax-$version.aab" -Force
Copy-Item android\app\build\outputs\apk\release\app-release.apk "release\MusicMax-$version.apk" -Force
# The website hands out this copy. Anyone can sign with the shared test key, so such a build never goes there.
if (Test-Path android-key\key.properties) { Copy-Item "release\MusicMax-$version.apk" site\public\MusicMax.apk -Force }
else { Write-Warning 'Signed with the shared test key, so the website copy was not changed. Run scripts\create-key.ps1 first.' }
Get-ChildItem release | Format-Table Name, @{ n = 'MB'; e = { [math]::Round($_.Length / 1MB, 1) } }
