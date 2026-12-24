# Signs the built APK with your JIIT Toppers key and publishes it on the site.
# Run from the android folder:  powershell -ExecutionPolicy Bypass -File .\sign-apk.ps1
# You type the key's passwords yourself; they are never saved anywhere.
$ErrorActionPreference = 'Stop'
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:USERPROFILE\Android\Sdk" }
$tools = Get-ChildItem "$sdk\build-tools" | Sort-Object Name -Descending | Select-Object -First 1
$keystore = Join-Path $PSScriptRoot 'jiit-toppers.keystore'
$unsigned = Join-Path $PSScriptRoot 'app\build\outputs\apk\release\app-release-unsigned.apk'
$dist = Join-Path $PSScriptRoot 'dist'
$aligned = Join-Path $dist 'aligned.apk'
$signed = Join-Path $PSScriptRoot '..\public\downloads\jiit-toppers.apk'

if (-not (Test-Path $unsigned)) { throw "Build first: the unsigned APK is missing ($unsigned)." }

if (-not (Test-Path $keystore)) {
  Write-Host "`nCreating your signing key. Choose a strong password and keep it safe:" -ForegroundColor Yellow
  Write-Host "every future update must be signed with this same key and password.`n" -ForegroundColor Yellow
  keytool -genkeypair -v -keystore $keystore -alias jiit-toppers -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=JIIT Toppers, O=JIIT Toppers, C=IN"
}

New-Item -ItemType Directory -Force $dist | Out-Null
New-Item -ItemType Directory -Force (Split-Path $signed) | Out-Null
& "$($tools.FullName)\zipalign.exe" -f -p 4 $unsigned $aligned
Write-Host "`nSigning the APK (enter the key password):" -ForegroundColor Yellow
& "$($tools.FullName)\apksigner.bat" sign --ks $keystore --ks-key-alias jiit-toppers --out $signed $aligned
& "$($tools.FullName)\apksigner.bat" verify $signed
Remove-Item $aligned

Write-Host "`nPublished: public\downloads\jiit-toppers.apk" -ForegroundColor Green
Write-Host "Set this on the site as ANDROID_APP_SHA256 (enter the keystore password again):" -ForegroundColor Green
keytool -list -v -keystore $keystore -alias jiit-toppers | Select-String 'SHA256:'
