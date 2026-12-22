#!/bin/bash
# Installs Twerp on the Echo and connects him to Home Assistant. Lineage stays installed underneath.
set -euo pipefail
cd "$(dirname "$0")"; P=com.kingmustard.twerp
command -v adb >/dev/null || { echo "adb is missing. Run: sudo apt install -y adb"; exit 1; }
command -v curl >/dev/null || { echo "curl is missing. Run: sudo apt install -y curl"; exit 1; }
[ -f Twerp.apk ] || { echo "Put Twerp.apk in the same folder as this script."; exit 1; }
n=$(adb devices | awk 'NR>1 && $2=="device"' | wc -l)
[ "$n" = 1 ] || { adb devices; echo "I need exactly one device that says 'device'. If it says 'unauthorized', tap Allow on the Echo."; exit 1; }
who=$(adb shell getprop ro.product.device </dev/null | tr -d '\r')
[ "$who" = checkers ] || { read -rp "This device calls itself '$who', not 'checkers'. Install anyway? [y/N] " a; [ "$a" = y ] || exit 1; }

read -rp "Home Assistant address, like http://192.168.1.50:8123: " URL; URL=${URL%/}; [ -n "$URL" ] || { echo "I need the address."; exit 1; }
echo "Token: in Home Assistant click your name, then Security, then Create token at the bottom."
read -rsp "Paste the token (it stays hidden): " TOKEN; echo
read -rp "Dashboard page (Enter for the default one): " DASH
code=$(printf 'header = "Authorization: Bearer %s"\n' "$TOKEN" | curl -s -m 10 -o /dev/null -w '%{http_code}' -K - "$URL/api/" || true)
case "$code" in
  200) echo "Home Assistant says the token works.";;
  401) echo "Home Assistant rejected that token. Nothing was installed."; exit 1;;
  *) echo "I can't reach Home Assistant at $URL (got '$code'). Nothing was installed."; exit 1;;
esac

adb install -r -g Twerp.apk </dev/null
adb shell am force-stop $P </dev/null
# Goes into Twerp's private storage; he reads it once and deletes the file.
URL="$URL" TOKEN="$TOKEN" DASH="$DASH" python3 -c 'import json,os;print(json.dumps({"url":os.environ["URL"],"token":os.environ["TOKEN"],"dash":os.environ["DASH"]}))' \
  | adb shell "run-as $P sh -c 'mkdir -p files && cat > files/config.json'"
adb shell am start -n $P/.MainActivity </dev/null >/dev/null
read -rp "Make Twerp the home screen, so the Echo boots into him? [Y/n] " a
[ "$a" = n ] || adb shell cmd package set-home-activity $P/.MainActivity </dev/null
echo; echo "Done. Tap below his eyes and say something."
echo "To remove him and go back to plain Lineage: adb uninstall $P"
