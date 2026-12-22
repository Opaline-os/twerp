#!/bin/bash
# Builds Twerp.apk with Debian/Ubuntu's own Android tools:
#   sudo apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java default-jdk-headless
set -euo pipefail
cd "$(dirname "$0")"; J=/usr/share/java/com.android.android-23.jar; O=build; rm -rf $O; mkdir -p $O/{stub/android/webkit,stubc,classes}
# Android 8's class for "the web view crashed", which the Android 6 library does not have. Only for compiling; it is not packed.
echo 'package android.webkit; public abstract class RenderProcessGoneDetail { public abstract boolean didCrash(); public abstract int rendererPriorityAtExit(); }' > $O/stub/android/webkit/RenderProcessGoneDetail.java
sed 's/@Override \(public boolean onRenderProcessGone\)/\1/' src/com/kingmustard/twerp/MainActivity.java > $O/MainActivity.java
javac -nowarn -source 8 -target 8 -bootclasspath $J -d $O/stubc $O/stub/android/webkit/*.java 2>&1 | grep -v -i 'warning\|picked up' || true
javac -nowarn -source 8 -target 8 -bootclasspath $J -cp $O/stubc -d $O/classes $O/MainActivity.java src/com/kingmustard/twerp/{Mic,Gain,Wake,Ears}.java 2>&1 | grep -v -i 'warning\|picked up' || true
dalvik-exchange --dex --min-sdk-version=26 --output=$O/classes.dex $O/classes 2>&1 | grep -v -i 'picked up' || true
aapt package -f -M AndroidManifest.xml -S res -A assets -I $J -F $O/raw.apk
aapt list $O/raw.apk >/dev/null
(cd $O && aapt add raw.apk classes.dex >/dev/null)
zipalign -f 4 $O/raw.apk $O/aligned.apk
[ -f twerp.keystore ] || keytool -genkeypair -keystore twerp.keystore -storepass twerptwerp -keypass twerptwerp -alias twerp -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Twerp" 2>/dev/null
apksigner sign --min-sdk-version 26 --ks twerp.keystore --ks-pass pass:twerptwerp --key-pass pass:twerptwerp --out Twerp.apk $O/aligned.apk 2>/dev/null
rm -f Twerp.apk.idsig; ls -l Twerp.apk
