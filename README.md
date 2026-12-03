# Raptee.HV TV Launcher

An Android TV home launcher with a D-pad-friendly interface, six Raptee motorcycle variants, and offline T30 and T30 Sport spec sheets. The bike carousel advances every four seconds with horizontal slide-in and slide-out transitions.

![Raptee.HV TV Home with six bike choices and shortcuts for Playlist Loop and YouTube](docs/images/android-tv-home.png)

- `launcher/` contains the Android app and its integrations for installed apps, TV inputs, and settings.
- `raptee-tv/` contains the launcher interface and bundled assets.
- `playlist/` contains the separate Playlist Loop app.

## Build and install

See the [Android TV installation and update guide](docs/ANDROID_TV_SETUP.md) for wireless pairing, configuring both apps on a new TV, and restoring the previous Home app.

See the [tools and reversible cleanup guide](docs/ANDROID_TV_TOOLS_AND_CLEANUP.md) for downloading ADB, sideloading APKs, and disabling or restoring optional TV apps.

Use the [coding-agent setup prompt](docs/CODING_AGENT_PLAYBOOK.md) to give any coding agent the full workflow and your own launcher UI reference.

Use JDK 17, Gradle 8.14.3, Android SDK Platform 36, and Android Platform Tools. Set `ANDROID_HOME` to your Android SDK directory.

```sh
gradle :launcher:assembleDebug
adb -s <tv-serial> install -r launcher/build/outputs/apk/debug/launcher-debug.apk
```

Open **Raptee.HV TV** from the TV's app list. To open it with the Home button, select it as the Home app in Android TV settings.

## Playlist Loop

The separate `playlist/` app plays a public or unlisted YouTube playlist in a full-screen loop. Enter the link once on the TV. During playback, press Back or OK to open the queue, select a video, or adjust volume. The app remembers the link and audio settings on that TV.

```sh
gradle :playlist:assembleDebug
adb -s <tv-serial> install -r playlist/build/outputs/apk/debug/playlist-debug.apk
```

Open **Playlist Loop** from the first tile on the Raptee.HV TV home screen or from Android TV's app list. Playback uses the [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference).

## Specifications and assets

The in-app specifications and color lineup follow the [Raptee.HV specifications](https://www.rapteehv.com/#spec) and [T30 and T30 Sport model guide](https://www.rapteehv.com/blogs/meet-the-t30-and-t30-sport-two-ways-to-be-more/).

The [SIL Open Font License](raptee-tv/assets/bebas-neue-OFL.txt) for Bebas Neue Regular is included with the font.
