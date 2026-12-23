#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"/..
sdk=${ANDROID_HOME:-"$HOME/Library/Android/sdk"}
export JAVA_HOME=${JAVA_HOME:-$(/usr/libexec/java_home -v11)}
export PATH="$sdk/build-tools/33.0.2:$JAVA_HOME/bin:$PATH"
lib="$sdk/platforms/android-33/android.jar"
mod=../xishuipang-flat/modules/stream-playback/android/src/main
site=Site
apk=StreamReader-debug.apk
sources=(android/Reader.java android/Media.java)
debug=true
if [[ "${1:-}" == --test ]]; then
  export STREAM_RELEASE=1
  site=build/release/Site
  apk=build/release/StreamReader-test.apk
  debug=false
else
  export STREAM_RELEASE=0
fi
node build.cjs
mkdir -p build
out=$(mktemp -d "$PWD/build/apk-XXXXX")
trap 'rm -rf "$out"' EXIT
mkdir -p "$out"/{classes,gen}
if [[ "$debug" == false ]]; then
  bash android/release-sources.sh "$out/gen"
  sources=("$out/gen/Reader.java" "$out/gen/Media.java")
fi
aapt package --auto-add-overlay -f -m -J "$out/gen" -M android/AndroidManifest.xml -S android/res -S "$mod/res" -I "$lib" -A "$site" -F "$out/package.apk"
echo "package org.stream.audio;final class BuildConfig{static final boolean DEBUG=$debug;}"  > "$out/gen/BuildConfig.java"
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$lib" -classpath "$sdk/build-tools/33.0.2/core-lambda-stubs.jar" -d "$out/classes" "$out/gen/org/stream/audio/R.java" "$out/gen/BuildConfig.java" "$mod/java/org/stream/audio/PlaybackService.java" "${sources[@]}"
jar cf "$out/app.jar" -C "$out/classes" .
d8 --min-api 26 --lib "$lib" --output "$out" "$out/app.jar"
(cd "$out"; aapt add package.apk classes.dex)
zipalign -f 4 "$out/package.apk" "$out/aligned.apk"
key=build/local-debug.keystore
if [ ! -e "$key" ]; then
  keytool -genkeypair -keystore "$key" -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 9000 -dname "CN=Android Debug,O=Local Development,C=CA"
fi
apksigner sign --ks "$key" --ks-pass pass:android --key-pass pass:android --out "$apk" "$out/aligned.apk"
apksigner verify --verbose "$apk"
aapt dump badging "$apk" | grep -E "^package:|^application-label:|^launchable-activity:"
ls -lh "$apk"
