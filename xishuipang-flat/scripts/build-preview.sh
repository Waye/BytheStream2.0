#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
export PATH="$HOME/.nvm/versions/node/v20.19.4/bin:$PATH"
export EXPO_NO_TELEMETRY=1
npm run reader:prepare
mkdir -p .expo/build
ios(){
  [ -f ios/Podfile.lock ] || (cd ios && pod install) || return 1
  xcodebuild -workspace "$PWD/ios/Preview.xcworkspace" -scheme Preview -configuration Debug \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath "$PWD/ios/build/Derived" \
    CODE_SIGNING_ALLOWED=NO ONLY_ACTIVE_ARCH=YES ARCHS=arm64 -jobs 4 build
}
android(){
  export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
  if [ -z "${JAVA_HOME:-}" ]; then
    for j in "$HOME"/.gradle/jdks/*17*/*/Contents/Home "/Applications/Android Studio.app/Contents/jbr/Contents/Home"; do
      if [ -x "$j/bin/java" ]; then export JAVA_HOME="$j"; break; fi
    done
  fi
  export NODE_ENV=development
  (cd android && ./gradlew --max-workers 3 :app:assembleDebug -PreactNativeArchitectures=arm64-v8a)
}
result=0
for platform in "$@"; do
  case "$platform" in
    ios|android) ;;
    *) echo "Usage: bash scripts/build-preview.sh ios android"; exit 2;;
  esac
  log="$PWD/.expo/build/$platform.log"
  echo "Building $platform … $log"
  if "$platform" >"$log" 2>&1; then echo "$platform OK"
  else grep -Ei 'error:|what went wrong|failed|exception' "$log" | tail -12; tail -5 "$log"; result=1; fi
done
exit "$result"
