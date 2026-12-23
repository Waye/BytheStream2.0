#!/bin/bash
set -euo pipefail
sed '/JSONObject preview(/,/^    }$/d' android/Media.java > "$1/Media.java"
sed '/case "debug":/,/case "share":/{ /case "share":/!d; }' android/Reader.java > "$1/Reader.java"
