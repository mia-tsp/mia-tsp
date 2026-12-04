$ErrorActionPreference = "Stop"

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$passwordFile = Join-Path $PSScriptRoot "signing\mia-tsp-release-password.txt"
$password = (Get-Content $passwordFile -Raw).Trim()
if (-not $password) {
  throw "The Android signing password file is empty."
}

$env:BUBBLEWRAP_KEYSTORE_PASSWORD = $password
$env:BUBBLEWRAP_KEY_PASSWORD = $password

try {
  docker run --rm --interactive `
    --mount "type=bind,source=$projectRoot,target=/workspace" `
    --mount "type=volume,source=mia-tsp-bubblewrap-sdk,target=/root/.bubblewrap/android_sdk" `
    --mount "type=volume,source=mia-tsp-gradle-cache,target=/root/.gradle" `
    --workdir /workspace/android `
    --env BUBBLEWRAP_KEYSTORE_PASSWORD `
    --env BUBBLEWRAP_KEY_PASSWORD `
    --entrypoint sh ghcr.io/googlechromelabs/bubblewrap:latest `
    -lc "bubblewrap update --manifest=/workspace/android/twa-manifest.json --skipVersionUpgrade && yes | bubblewrap build --manifest=/workspace/android/twa-manifest.json --directory=/workspace/android"
  if ($LASTEXITCODE -ne 0) {
    throw "Bubblewrap could not build the signed Android APK."
  }

  Copy-Item (Join-Path $PSScriptRoot "app-release-signed.apk") (Join-Path $projectRoot "public\mia-tsp.apk") -Force
} finally {
  Remove-Item Env:BUBBLEWRAP_KEYSTORE_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:BUBBLEWRAP_KEY_PASSWORD -ErrorAction SilentlyContinue
}
