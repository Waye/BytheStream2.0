#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp OPPO.command Check-OPPO.command "$tmp"
cd "$tmp"
mkdir -p platform-tools android/app/build/outputs/apk/debug
echo test >android/app/build/outputs/apk/debug/app-debug.apk
export ANDROID_HOME="$tmp" PATH="$tmp:$PATH"
printf '#!/bin/bash\necho packager-status:running\n' >curl
printf '#!/bin/bash\nexit 0\n' >sleep
cat >platform-tools/adb <<'ADB'
#!/bin/bash
echo "$*" >>calls
case "$*" in
start-server) ;;
'-d get-state')
  case "$scenario" in
  unauthorized|offline) echo "error: device $scenario" >&2; exit 1 ;;
  missing) echo 'error: no devices/emulators found' >&2; exit 1 ;;
  multiple) echo 'error: more than one device/emulator' >&2; exit 1 ;;
  pending) if [ ! -f ready ]; then touch ready; echo unauthorized; exit 1; fi ;;
  esac
  echo device ;;
'-d get-serialno') echo USBTEST ;;
'-s USBTEST shell getprop ro.product.brand') if [ "$scenario" = wrong ]; then echo Other; else printf 'OPPO\r\n'; fi ;;
'-s USBTEST shell getprop ro.product.model') echo Pad ;;
'-s USBTEST shell pm path com.xishuipang.reader.preview') echo 'package:/demo/base.apk' ;;
'-s USBTEST shell dumpsys window')
  if [ "$scenario" = background ] || { [ "$scenario" = switched ] && [ -f clicked ]; }; then
    echo 'mCurrentFocus=Window{abcd u0 com.other/.activity}'
  else
    echo 'mCurrentFocus=Window{abcd u0 com.xishuipang.reader.preview/.MainActivity}'
  fi ;;
'-s USBTEST exec-out screencap -p')
  touch clicked
  if [ "$scenario" != invalid ]; then printf '\211PNG\r\n\032\n'; fi ;;
'-s USBTEST install -r '*) [ "$scenario" != failed ] ;;
'-s USBTEST reverse --list') if [ "$scenario" = conflict ]; then echo 'UsbFfs tcp:8081 tcp:8888'; fi ;;
'-s USBTEST reverse tcp:'*|'-s USBTEST shell am start '*) ;;
*) exit 2 ;;
esac
ADB
chmod +x platform-tools/adb sleep curl
for scenario in single pending missing unauthorized offline multiple wrong failed conflict; do
  export scenario
  : >calls
  result=0
  bash OPPO.command >out 2>&1 || result=$?
  case "$scenario" in
  single|pending)
    [ "$result" = 0 ]
    grep -q 'am start .*com.xishuipang.reader.preview' calls
    grep -q 'reverse tcp:8081 tcp:8081' calls
    grep -q 'reverse tcp:4000 tcp:4000' calls ;;
  *)
    [ "$result" != 0 ]
    if grep -q 'am start' calls; then exit 1; fi
    if [[ "$scenario" != failed && "$scenario" != conflict ]] && grep -q 'install -r' calls; then exit 1; fi ;;
  esac
  echo "PASS $scenario"
done

for scenario in captured background switched invalid; do
  : >calls
  rm -f clicked
  result=0
  bash Check-OPPO.command >out 2>&1 || result=$?
  if [ "$scenario" = captured ]; then
    [ "$result" = 0 ] && [ -s .expo/build/oppo-preview.png ] || { cat out; exit 1; }
  else
    [ "$result" != 0 ]
    [ ! -f .expo/build/oppo-preview.png ]
  fi
  if [ "$scenario" = background ] && grep -q screencap calls; then exit 1; fi
  if grep -q 'install -r' calls; then exit 1; fi
  echo "PASS $scenario"
done
scenario=single
rm -f .expo/build/oppo-preview.png
printf 'n\n' | bash OPPO.command --check >out
[ ! -e .expo/build/oppo-preview.png ]
printf '\n' | bash OPPO.command --check >out
[ -s .expo/build/oppo-preview.png ]
echo 'PASS install + check, capture only on confirmation'
