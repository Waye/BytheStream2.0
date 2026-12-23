#!/bin/bash
# Offline bundle build. Debug keystores are never used here.
set -euo pipefail
cd "$(dirname "$0")"/..
sdk=${ANDROID_HOME:-"$HOME/Library/Android/sdk"}
export JAVA_HOME=${JAVA_HOME:-$(/usr/libexec/java_home -v11)}
tools=${STREAM_BUILD_TOOLS:-"$(ls -d "$sdk"/build-tools/* | sort -V | tail -1)"}
export PATH="$tools:$JAVA_HOME/bin:$PATH"
lib="$sdk/platforms/android-36/android.jar"
if [[ ! -f "$lib" ]];then
 lib="$sdk/platforms/android-33/android.jar"
 echo 'SDK 36 not installed. Compiling against API 33 stubs with targetSdk 36. Re-test on Android 16.'
fi
bundle(){
 if [[ -n "${BUNDLETOOL_JAR:-}" ]];then
   java -jar "$BUNDLETOOL_JAR" "$@"
 else
   local jars
   jars=$(find "$HOME/.gradle/caches/modules-2/files-2.1" -name '*.jar' -type f | paste -sd: -)
   java -cp "$jars" com.android.tools.build.bundletool.BundleToolMain "$@"
 fi
}
export STREAM_RELEASE=1
node build.cjs
node tests/session.cjs
mod=../xishuipang-flat/modules/stream-playback/android/src/main
out=$(mktemp -d "$PWD/build/bundle.XXXXXX")
trap 'rm -rf "$out"' EXIT
dest="$PWD/build/release"
mkdir -p "$out"/{classes,gen,resources,base/dex,base/manifest}
cp -R android/res/. "$out/resources/"
cp -R "$mod/res/." "$out/resources/"
aapt2 compile --dir "$out/resources" -o "$out/res.zip"
aapt2 link --proto-format -o "$out/base.apk" -I "$lib" --manifest android/AndroidManifest.xml \
  -A "$dest/Site" --java "$out/gen" "$out/res.zip"
unzip -qo "$out/base.apk" -d "$out/base"
mv "$out/base/AndroidManifest.xml" "$out/base/manifest/"
echo 'package org.stream.audio;final class BuildConfig{static final boolean DEBUG=false;}' > "$out/gen/BuildConfig.java"
# Exclude the local preview transport at source, as well as disabling debug calls.
bash android/release-sources.sh "$out/gen"
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$lib" -classpath "$tools/core-lambda-stubs.jar" -d "$out/classes" \
 "$out/gen/org/stream/audio/R.java" "$out/gen/"*.java "$mod/java/org/stream/audio/PlaybackService.java"
jar cf "$out/app.jar" -C "$out/classes" .
d8 --release --min-api 26 --lib "$lib" --output "$out/base/dex" "$out/app.jar"
(cd "$out/base"; zip -Xqr "$out/base.zip" .)
bundle build-bundle --modules="$out/base.zip" --output="$out/StreamReader.aab"
bundle validate --bundle="$out/StreamReader.aab"
bundle dump manifest --bundle="$out/StreamReader.aab" > "$out/manifest.xml"
grep -q 'targetSdkVersion="36"' "$out/manifest.xml"
if grep -aqE 'StreamPreview|reload-spki|/live/' "$out/base/dex/classes.dex";then echo "dev transport in release" >&2; exit 1;fi
if [[ -n "${STREAM_UPLOAD_KEYSTORE:-}" ]];then
 : "${STREAM_UPLOAD_ALIAS:?Upload alias required}"
 if [[ "$STREAM_UPLOAD_KEYSTORE" == *debug* ]];then echo "Refusing debug key" >&2; exit 1;fi
 jarsigner -keystore "$STREAM_UPLOAD_KEYSTORE" -storepass:env STREAM_STORE_PASS -keypass:env STREAM_KEY_PASS "$out/StreamReader.aab" "$STREAM_UPLOAD_ALIAS"
 jarsigner -verify "$out/StreamReader.aab"
 file=StreamReader-signed.aab
else
 file=StreamReader-unsigned.aab
fi
cp "$out/manifest.xml" "$dest/AndroidManifest.xml"
mv "$out/StreamReader.aab" "$dest/$file"
ls -lh "$dest/$file"
