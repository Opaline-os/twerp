# Twerp

A small, smart-mouthed assistant for the Echo Show 5. He's a pair of eyes, he runs on top of LineageOS, and he talks to your own Home Assistant instead of Amazon.

![Twerp's screens](docs/screens.png)

The name comes from TWRP, the recovery software used to free the Echo he lives on.

## What he does

- Wakes up to **"Hey Twerp"**, "Okay Twerp" or just "Twerp". That part runs on the Echo itself.
- Sets timers and alarms, controls your lights, shows the weather and pulls up pictures.
- Plays internet radio, or your own music from Jellyfin.
- Remembers the conversation, plus facts you tell him to remember.
- Sleeps at night. Only "Hey Twerp" or holding the screen for 3 seconds wakes him, and alarms still ring.
- Protects the screen from burn-in by moving the clock every second.
- Has no ads and no account of his own.

## What you need

- An Echo Show 5, 1st gen (`checkers`), already unlocked and running LineageOS. **This project does not unlock it.** It has only been tested on that model.
- [Home Assistant](https://www.home-assistant.io/) with an Assist pipeline that has speech to text, a conversation agent and text to speech. [Piper](https://github.com/rhasspy/piper) works well for the voice.
- A Mac or Linux computer with `adb`, `curl` and Python 3.

## Install

1. Download `Twerp.apk` from Releases and put it in this folder, or build it yourself (below).
2. In Home Assistant, click your name, then **Security**, then create a long-lived access token.
3. Turn on USB debugging on the Echo, plug it in, and run:

```
bash setup-twerp.sh
```

Lineage stays underneath. To remove him: `adb uninstall com.kingmustard.twerp`

`twerp-personality.txt` is the personality, if you'd like to paste it into your conversation agent's instructions.

## Build it

On Debian or Ubuntu, no Android Studio needed:

```
sudo apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java default-jdk-headless
bash build.sh
```

The first build makes a signing key, `twerp.keystore`. **Keep it and never commit it.** Android only installs an update signed with the same key, so you can't switch between your own build and a release without uninstalling first.

## Boot logo (optional)

`boot/install-boot.py` swaps in Twerp's boot animation and power-on logo. **The logo step writes to the bootloader area, and a bad write there could brick the Echo.** It refuses to write unless it finds the one exact logo it expects, and `--undo` puts things back. Look first with:

```
python3 boot/install-boot.py --check
```

## Privacy

Listening for his name happens on the Echo. After that, your voice goes to your Home Assistant, then to whatever speech and AI services you picked there. Weather comes from Open-Meteo, pictures from Wikimedia Commons, and radio from Radio Browser. Your token is stored in the app's private storage. The app is a debuggable build, so anyone with USB debugging access to the Echo could read it.

## What's in here

| Folder | What it is |
|---|---|
| `assets/` | Twerp himself: eyes, brain, commands, music, wake word models |
| `src/` | The Android side: microphone, wake word, dashboard |
| `boot/` | Boot logo and animation |
| `training/` | How the wake words were trained |
| `test/` | Tests against a fake Home Assistant |

To run the tests:

```
pip install aiohttp pillow playwright && playwright install chromium
node test/parse.test.js && python3 test/e2e.py
```

## Credits

- Inspired by Chives, from Costa Creates.
- Built with Claude.
- Font: Fredoka, under the SIL Open Font License (`assets/FONT-LICENSE.txt`).
- Wake word training: Kokoro and Piper voices through sherpa-onnx, and MS-SNSD for speech and noise.

## License

The code is MIT. The two wake word models (`assets/*.bin`) were trained partly on voices with non-commercial licenses, so treat those as non-commercial.

Not affiliated with Amazon, Home Assistant or TeamWin.
