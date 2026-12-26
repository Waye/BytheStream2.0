#!/bin/bash
# Install the arm64 development client alongside the archival app. Scope USB actions to one OPPO.
set -eu
cd "$(dirname "$0")"
adb="${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb"
if [ ! -x "$adb" ]; then adb=$(command -v adb) || { echo '找不到 Android platform-tools。'; exit 1; }; fi
apk="$PWD/android/app/build/outputs/apk/debug/app-debug.apk"
[ -s "$apk" ] || { echo '请先等 Android 编译成功，或运行 bash scripts/build-preview.sh android'; exit 1; }
curl -fsS --max-time 4 http://127.0.0.1:8081/status | grep -q 'packager-status:running' || { echo '请先在另一个窗口运行 Preview.command'; exit 1; }
serial=''
for id in $("$adb" devices -l | awk '$2=="device" && /usb:/{print $1}'); do
  brand=$("$adb" -s "$id" shell getprop ro.product.brand | tr -d '\r' | tr '[:upper:]' '[:lower:]')
  [ "$brand" = oppo ] || continue
  [ -z "$serial" ] || { echo '检测到多台 OPPO，请只连接要测试的平板。'; exit 1; }
  serial=$id
done
[ -n "$serial" ] || { echo '未发现已授权的 OPPO USB 设备。请检查数据线、USB 调试和屏幕上的授权提示。'; exit 1; }
pad(){ "$adb" -s "$serial" "$@"; }
pad shell getprop ro.product.model
pad install -r "$apk"
for port in 8081 4000; do
  target=$(pad reverse --list | awk -v spec="tcp:$port" '$2==spec{print $3}')
  if [ -n "$target" ] && [ "$target" != "tcp:$port" ]; then
    echo "设备端口 $port 已用于其他服务，请先检查 adb reverse --list"
    exit 1
  fi
  pad reverse "tcp:$port" "tcp:$port"
done
pad shell am start -W -a android.intent.action.VIEW -d 'exp+xishuipang://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081' com.xishuipang.reader.preview
echo '请保持 USB 连接和 Preview.command 窗口运行。'
