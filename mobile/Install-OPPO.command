#!/bin/bash
# One local APK, one named USB model. Never change the device's security settings or uninstall user data.
set -euo pipefail
cd "$(dirname "$0")"
sdk=${ANDROID_HOME:-"$HOME/Library/Android/sdk"}
adb="$sdk/platform-tools/adb"
apk="$PWD/StreamReader-debug.apk"
[ -x "$adb" ] && [ -f "$apk" ] || { echo "没有找到 Android SDK 或安装包。";exit 1; }
"$sdk/build-tools/33.0.2/apksigner" verify "$apk"
echo '请在 OPPO Pad Mini 上确认这台 Mac 的调试授权。只会安装本目录的《溪水旁》。'
"$adb" start-server
for ((i=0;i<90;i++)); do
  matches=$("$adb" devices -l | awk '$2=="device" && $1 !~ /^emulator-/ && $1 !~ /:/ {print $1}')
  for serial in $matches; do
    brand=$("$adb" -s "$serial" shell getprop ro.product.brand | tr -d '\r' | tr '[:upper:]' '[:lower:]')
    [ "$brand" = oppo ] || continue
    model=$("$adb" -s "$serial" shell getprop ro.product.model | tr -d '\r')
    echo "找到 OPPO $model"
    read -r -p "确认这是你的 OPPO Pad Mini，按回车安装，输入 n 取消 " choice
    [ -z "$choice" ] || exit 0
    "$adb" -s "$serial" install -r "$apk"
    "$adb" -s "$serial" shell am start -W -n org.stream.audio/.Reader
    echo '已启动《溪水旁》。请在平板上检查首页、横竖屏和锁屏播放。'
    exit 0
  done
  sleep 2
done
echo '没有发现已授权的 OPPO 平板。检查开发者选项中的 USB 调试和数据线连接。'
exit 1
