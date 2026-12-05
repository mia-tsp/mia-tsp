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
  docker run --rm `
    --mount "type=bind,source=$projectRoot,target=/workspace" `
    --mount "type=volume,source=mia-tsp-bubblewrap-sdk,target=/root/.bubblewrap/android_sdk" `
    --mount "type=volume,source=mia-tsp-gradle-cache,target=/root/.gradle" `
    --workdir /workspace/android `
    --env ANDROID_HOME=/root/.bubblewrap/android_sdk `
    --env BUBBLEWRAP_KEYSTORE_PASSWORD `
    --env BUBBLEWRAP_KEY_PASSWORD `
    --entrypoint sh ghcr.io/googlechromelabs/bubblewrap:latest `
    -lc "./gradlew --no-daemon :app:assembleRelease && rm -f /workspace/android/app-release-aligned.apk /workspace/android/app-release-signed.apk && /root/.bubblewrap/android_sdk/build-tools/36.1.0/zipalign -f -p 4 /workspace/android/app/build/outputs/apk/release/app-release-unsigned.apk /workspace/android/app-release-aligned.apk && /root/.bubblewrap/android_sdk/build-tools/36.1.0/apksigner sign --ks /workspace/android/signing/mia-tsp-release.keystore --ks-key-alias mia-tsp --ks-pass env:BUBBLEWRAP_KEYSTORE_PASSWORD --key-pass env:BUBBLEWRAP_KEY_PASSWORD --out /workspace/android/app-release-signed.apk /workspace/android/app-release-aligned.apk && /root/.bubblewrap/android_sdk/build-tools/36.1.0/apksigner verify --verbose /workspace/android/app-release-signed.apk"
  if ($LASTEXITCODE -ne 0) {
    throw "Bubblewrap could not build the signed Android APK."
  }

  Copy-Item (Join-Path $PSScriptRoot "app-release-signed.apk") (Join-Path $projectRoot "public\mia-tsp.apk") -Force
} finally {
  Remove-Item Env:BUBBLEWRAP_KEYSTORE_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:BUBBLEWRAP_KEY_PASSWORD -ErrorAction SilentlyContinue
}
