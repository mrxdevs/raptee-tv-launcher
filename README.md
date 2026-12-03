# Raptee.HV TV Launcher

An Android TV home launcher with a D-pad-friendly interface, six Raptee motorcycle variants, and offline T30 and T30 Sport spec sheets. The bike carousel advances every four seconds with horizontal slide-in and slide-out transitions.

- `launcher/` contains the Android app and its integrations for installed apps, TV inputs, and settings.
- `raptee-tv/` contains the launcher interface and bundled assets.

## Build and install

Use JDK 17, Gradle 8.14.3, Android SDK Platform 36, and Android Platform Tools. Set `ANDROID_HOME` to your Android SDK directory.

```sh
gradle :launcher:assembleDebug
adb -s <tv-serial> install -r launcher/build/outputs/apk/debug/launcher-debug.apk
```

Open **Raptee.HV TV** from the TV's app list. To open it with the Home button, select it as the Home app in Android TV settings.

## Specifications and assets

The in-app specifications and color lineup follow the [Raptee.HV specifications](https://www.rapteehv.com/#spec) and [T30 and T30 Sport model guide](https://www.rapteehv.com/blogs/meet-the-t30-and-t30-sport-two-ways-to-be-more/).

The [SIL Open Font License](raptee-tv/assets/bebas-neue-OFL.txt) for Bebas Neue Regular is included with the font.
