# Adaptive Soundscape

Adaptive Soundscape is an offline app for listening to evolving environments while working, relaxing, or falling asleep. Choose Rainy Room, Night Train, Forest Cabin, Ocean at Night, or Café, then adjust the layers or save your mix.

## Run and verify

### Test on your desktop

With Node.js 22 or newer, start the local web preview from the repository root:

```bash
npm run dev
```

Open the loopback address printed in the terminal, usually `http://127.0.0.1:4173`. There are no npm dependencies to install. If the port is in use, use `PORT=4174 npm run dev`.

The browser version reads the five scenes shared with Android and adds Creekside, Summer Night, and City at Dusk. It mixes local field recordings and 48 kHz procedural textures using changing offsets, overlapping fades, and subtle stereo movement. Scene animations respond to individual mixer levels, the timer fade, and the audio signal of selected events.

Each browser scene has three mix presets. Presets set layer volume, tone, and event occurrence while keeping the master volume and timer. Adjust **Tone** for a warmer or brighter layer, and **Occurrence** to change how often an event plays. **Off** disables automatic events while keeping **Hear now** available. Saved mixes include these settings. Older mixes retain their levels and use neutral tone and normal occurrence.

**Hear only** temporarily isolates a continuous layer. **Restore full mix** brings the other layers back without changing their settings. **Hear now** plays an occasional sound at its current volume. While the full mix plays, releasing an occasional-sound slider also auditions that sound. Choose **Hide mixer and timers** to enlarge the scene, or **Test fade** to try a ten-second countdown.

The browser stores its mixes separately. Audio source credits are available in the app and [asset manifest](docs/AUDIO_ASSETS.md). Use Android to verify lock-screen controls, background service behaviour, and device performance.

Run the web unit tests with `npm test`.

### Run on Android

Use JDK 17 or 21 and an Android SDK with API 35. The app supports Android 8 and later. Set `ANDROID_HOME` to the SDK directory or use Android Studio to open this checkout.

```bash
./gradlew testDebugUnitTest lintDebug assembleDebug
./gradlew installDebug
./gradlew connectedDebugAndroidTest
```

Install and connected tests require a phone or emulator. The debug APK is produced at `app/build/outputs/apk/debug/app-debug.apk`.

## How it works

- Each scene has three continuous layers with different loop lengths and two independently scheduled intermittent sounds. The WAV generator overlaps each loop's end and start so the wrap does not fade to silence.
- A Media3 playback service owns playback, timing, focus handling, and media controls. The mixer applies per-layer gain and master gain to both continuous and active intermittent sounds.
- Focus, Relax, and Sleep presets run for 25, 45, and 60 minutes respectively. Each timer fades playback out over the last 30 seconds.
- DataStore saves the last mix and up to 20 named favourites. Compose draws a scene animation and updates it with the selected mix.
- Playback generates all sounds locally. See the [asset manifest](docs/AUDIO_ASSETS.md) and [release checklist](docs/RELEASE_CHECKLIST.md).

The Android sounds are procedural. Android recording integration and real-device listening are separate milestones.
