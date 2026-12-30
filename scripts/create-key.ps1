# Creates the key that signs Music Max. Run this once, and keep the android-key folder backed up:
# stores tie the app to this key for good. You type the password into a window; it is shown to nobody.
$ErrorActionPreference = 'Stop'
$folder = Join-Path $PSScriptRoot '..\android-key'
if (Test-Path "$folder\music-max.jks") { Write-Host 'A key already exists in android-key. Nothing was changed.'; exit 1 }
$keytool = if ($env:JAVA_HOME -and (Test-Path "$env:JAVA_HOME\bin\keytool.exe")) { "$env:JAVA_HOME\bin\keytool.exe" } else { 'keytool' }
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$form = New-Object Windows.Forms.Form -Property @{ Text = 'Music Max signing key'; ClientSize = '440,330'; StartPosition = 'CenterScreen'; FormBorderStyle = 'FixedDialog'; MaximizeBox = $false; TopMost = $true; Font = 'Segoe UI,10' }
function Add-Box($label, $top, $hidden) {
  $form.Controls.Add((New-Object Windows.Forms.Label -Property @{ Text = $label; Left = 24; Top = $top; Width = 392; Height = 22 }))
  $box = New-Object Windows.Forms.TextBox -Property @{ Left = 24; Top = $top + 24; Width = 392; UseSystemPasswordChar = $hidden }
  $form.Controls.Add($box); $box
}
$first = Add-Box 'Make up a password (8 or more characters, no spaces)' 16 $true
$again = Add-Box 'Type the same password again' 82 $true
$who = Add-Box 'Your name, shown as the publisher' 148 $false
$problem = New-Object Windows.Forms.Label -Property @{ Left = 24; Top = 214; Width = 392; Height = 44; ForeColor = 'Firebrick' }
$create = New-Object Windows.Forms.Button -Property @{ Text = 'Create key'; Left = 24; Top = 268; Width = 392; Height = 40 }
$create.Add_Click({
  if ($first.Text.Length -lt 8 -or $first.Text -notmatch '^[\x21-\x7E]+$' -or $first.Text.Contains('\')) {
    $problem.Text = 'Use at least 8 letters, numbers or symbols, without spaces or backslashes.'
  } elseif ($first.Text -cne $again.Text) { $problem.Text = 'The two passwords do not match.' }
  else { $form.DialogResult = 'OK' }
})
$form.Controls.AddRange(@($problem, $create)); $form.AcceptButton = $create
$form.Add_Shown({ $form.Activate(); $first.Focus() })
if ($form.ShowDialog() -ne 'OK') { Write-Host 'Closed. Nothing was created.'; exit 1 }
$password = $first.Text
$name = ($who.Text -replace '[^\p{L}\p{N} .-]', '').Trim(); if (-not $name) { $name = 'Music Max' }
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
