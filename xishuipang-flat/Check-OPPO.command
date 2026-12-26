#!/bin/bash
# One-shot, local inspection of the foreground Expo preview. Never install or change the device.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
dir=.expo/build
mkdir -p "$dir"
out="$dir/oppo-preview.png"
log="$dir/oppo-check.log"
rm -f "$out"
: >"$log"
report(){ printf '%s\n' "$1" | tee -a "$log"; }
fail(){ report "$1"; exit 1; }
adb="${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb"
if [ ! -x "$adb" ]; then adb=$(command -v adb) || fail '找不到 ADB。'; fi
"$adb" start-server || fail 'ADB 服务无法启动。'
state=$("$adb" -d get-state 2>&1) || true
[ "$state" = device ] || fail "没有识别到单台已授权的 USB 设备。ADB 返回 $state"
serial=$("$adb" -d get-serialno)
pad(){ "$adb" -s "$serial" "$@"; }
[ "$(pad shell getprop ro.product.brand | tr -d '\r' | tr '[:upper:]' '[:lower:]')" = oppo ] || fail '当前 USB 设备不是 OPPO。'
model=$(pad shell getprop ro.product.model | tr -d '\r')
report "已连接 OPPO ${model}"
pkg=com.xishuipang.reader.preview
pad shell pm path "$pkg" | grep '^package:' >/dev/null || fail '未安装 Expo 预览版。请运行 OPPO.command。'
report 'Expo 预览版已安装。'
links=$(pad reverse --list)
for port in 8081 4000; do
  if echo "$links" | awk -v p="tcp:$port" '$2==p && $3==p {ok=1} END{exit !ok}'; then
    report "USB 端口 $port 已转发。"
  else
    report "USB 端口 $port 未转发，重新运行 OPPO.command 可恢复。"
  fi
done
if curl -fsS --max-time 3 http://127.0.0.1:8081/status 2>/dev/null | grep -q 'packager-status:running'; then
  report 'Mac 上的 Metro 已启动。'
else report 'Mac 上的 Metro 未响应，请检查 Preview.command。'; fi
focused(){
  pad shell dumpsys window | tr -d '\r' | awk -v pkg="$pkg/" '/mCurrentFocus=/{if(index($0,pkg)) found=1} END{exit !found}'
}
focused || fail '请将溪水旁 Preview 放到前台全屏并收起通知栏再试。本次未截图。'
tmp=$(mktemp "$dir/oppo-frame.XXXXXXXX")
trap 'rm -f "$tmp"' EXIT
pad exec-out screencap -p >"$tmp" || fail '设备截图失败。'
focused || fail '当前页面发生切换，已丢弃截图。'
[ "$(head -c 8 "$tmp" | od -An -tx1 | tr -d ' \n')" = 89504e470d0a1a0a ] || fail '设备未返回可用的 PNG 画面。'
mv "$tmp" "$out"
report '已在 Mac 本地保存一张预览截图，没有开启持续录屏。'
