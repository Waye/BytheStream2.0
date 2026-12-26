#!/bin/bash
# Install the arm64 development client alongside the archival app. Scope USB actions to one OPPO.
set -euo pipefail
cd "$(dirname "$0")"
case "${1:-}" in
  ''|--check) ;;
  *) echo '用法：bash OPPO.command [--check]'; exit 2 ;;
esac
adb="${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb"
if [ ! -x "$adb" ]; then adb=$(command -v adb) || { echo '找不到 Android platform-tools。'; exit 1; }; fi
apk="$PWD/android/app/build/outputs/apk/debug/app-debug.apk"
[ -s "$apk" ] || { echo '请先等 Android 编译成功，或运行 bash scripts/build-preview.sh android'; exit 1; }
curl -fsS --max-time 4 http://127.0.0.1:8081/status | grep -q 'packager-status:running' || { echo '请先在另一个窗口运行 Preview.command'; exit 1; }
mkdir -p .expo/build
log=.expo/build/oppo.log
: >"$log"
status(){ printf '%s\n' "$1" | tee -a "$log"; }
"$adb" start-server || { status 'ADB 服务启动失败，请检查 Android platform-tools。'; exit 1; }
# The USB transport selector works even when macOS omits usb: from devices -l.
# Never fall back to the first connected emulator or wireless client.
status '正在等待一台 USB 平板，最多 40 秒。请解锁平板并保持连接。'
previous=''
for ((attempt=0; ; attempt++)); do
  state=$("$adb" -d get-state 2>&1) || true
  case "$state" in
    device) break ;;
    *unauthorized*) reason='平板尚未授权。请在平板上确认这台 Mac 的「允许 USB 调试」提示。' ;;
    *offline*) reason='平板已连接，但 ADB 离线。请解锁后重新连接数据线。' ;;
    *"more than one"*) status '检测到多台 Android USB 设备。请只保留要测试的 OPPO。'; exit 1 ;;
    *"no devices"*|*"no device"*|*"no USB"*|*"not found"*)
      reason='ADB 未看到 USB 设备。请检查数据线、USB 调试，并在平板 USB 选项中选择「文件传输」。' ;;
    *) status "无法检查 USB 设备状态。$state"; exit 1 ;;
  esac
  if [ "$reason" != "$previous" ]; then status "$reason"; previous=$reason; fi
  if [ "$attempt" -ge 20 ]; then status '等待超时，尚未安装。'; exit 1; fi
  sleep 2
done
serial=$("$adb" -d get-serialno)
[ -n "$serial" ] && [ "$serial" != unknown ] || { status '无法识别 USB 设备序列号。'; exit 1; }
pad(){ "$adb" -s "$serial" "$@"; }
brand=$(pad shell getprop ro.product.brand | tr -d '\r' | tr '[:upper:]' '[:lower:]')
model=$(pad shell getprop ro.product.model | tr -d '\r')
if [ "$brand" != oppo ]; then status "USB 设备为 $brand ${model}，未识别为 OPPO，已停止。"; exit 1; fi
status "已识别 OPPO ${model}，准备安装溪水旁 Preview。"
if ! pad install -r "$apk" 2>&1 | tee -a "$log"; then status '安装未成功。请检查平板上的安装提示和上方 ADB 报错。'; exit 1; fi
if ! pad shell pm path com.xishuipang.reader.preview | grep '^package:' >/dev/null; then
  status '安装后无法确认预览版包名。请先检查 USB 连接和系统安装提示。'
  exit 1
fi
status '安装成功，正在连接热更新服务。'
for port in 8081 4000; do
  target=$(pad reverse --list | awk -v spec="tcp:$port" '$2==spec{print $3}')
  if [ -n "$target" ] && [ "$target" != "tcp:$port" ]; then
    echo "设备端口 $port 已用于其他服务，请先检查 adb reverse --list"
    exit 1
  fi
  pad reverse "tcp:$port" "tcp:$port"
done
pad shell am start -W -a android.intent.action.VIEW -d 'exp+xishuipang://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081' com.xishuipang.reader.preview 2>&1 | tee -a "$log"
status '已发送启动请求。请保持 USB 连接和 Preview.command 窗口运行。'
if [ "${1:-}" = --check ]; then
  status '请等预览页打开并收起通知。按回车检查连接并保存一张本地截图，输入 n 跳过。'
  read -r choice || exit 0
  [ -z "$choice" ] || exit 0
  bash ./Check-OPPO.command
fi
