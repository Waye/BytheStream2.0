#!/bin/bash
# Build a local archive without uploading anything. A distribution team is opt-in.
set -euo pipefail
cd "$(dirname "$0")"/..
export STREAM_RELEASE=1
node build.cjs
node tests/session.cjs
flags=(CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO)
name=StreamReader-unsigned
if [[ -n "${STREAM_APPLE_TEAM:-}" ]]; then
 flags=("DEVELOPMENT_TEAM=$STREAM_APPLE_TEAM" CODE_SIGN_STYLE=Automatic)
 name=StreamReader
fi
dest="$PWD/build/release/$name.xcarchive"
xcodebuild -project ios/StreamReader.xcodeproj -scheme StreamReader -configuration Release \
 -destination 'generic/platform=iOS' -derivedDataPath "$PWD/build/ReleaseDerived" \
 -archivePath "$dest" "${flags[@]}" archive
app="$dest/Products/Applications/StreamReader.app"
test -s "$app/Assets.car"
test -s "$app/PrivacyInfo.xcprivacy"
diff -qr "$PWD/build/release/Site" "$app/Site"
if [[ "$name" = StreamReader ]];then codesign --verify --strict "$app";fi
printf '%s\n' "$dest"
