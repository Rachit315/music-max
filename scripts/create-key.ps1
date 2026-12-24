# Creates the key that signs Music Max. Run this once, and keep the android-key folder backed up:
# stores tie the app to this key for good. The password is typed by you and shown to nobody.
$ErrorActionPreference = 'Stop'
$folder = Join-Path $PSScriptRoot '..\android-key'
if (Test-Path "$folder\music-max.jks") { Write-Host 'A key already exists in android-key. Nothing was changed.'; exit 1 }
$keytool = if ($env:JAVA_HOME -and (Test-Path "$env:JAVA_HOME\bin\keytool.exe")) { "$env:JAVA_HOME\bin\keytool.exe" } else { 'keytool' }
$first = Read-Host 'Choose a password (at least 8 characters)' -AsSecureString
$again = Read-Host 'Type it again' -AsSecureString
$plain = { param($s) [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)) }
$password = & $plain $first
if ($password -cne (& $plain $again)) { Write-Host 'The two passwords do not match. Nothing was created.'; exit 1 }
if ($password.Length -lt 8 -or $password -notmatch '^[\x21-\x7E]+$' -or $password.Contains('\')) {
  Write-Host 'Use at least 8 letters, numbers or symbols, without spaces or backslashes.'; exit 1
}
$name = Read-Host 'Your name or company, as the publisher'
$name = ($name -replace '[^\p{L}\p{N} .-]', '').Trim(); if (-not $name) { $name = 'Music Max' }
New-Item -ItemType Directory -Force $folder | Out-Null
$env:MM_KEY_PASS = $password
try {
  & $keytool -genkeypair -keystore "$folder\music-max.jks" -storetype PKCS12 -alias music-max -keyalg RSA -keysize 4096 `
    -validity 10950 -dname "CN=$name" -storepass:env MM_KEY_PASS -keypass:env MM_KEY_PASS
  if ($LASTEXITCODE -ne 0) { throw 'keytool failed' }
} finally { Remove-Item Env:MM_KEY_PASS }
$lines = "storeFile=music-max.jks`nkeyAlias=music-max`nstorePassword=$password`n"
[IO.File]::WriteAllText((Join-Path (Resolve-Path $folder) 'key.properties'), $lines)
Write-Host 'Done. Back up the android-key folder somewhere safe, then run: npm run release'
