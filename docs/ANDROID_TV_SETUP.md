# Android TV installation and update guide

This repository builds two separate apps. You can install Playlist Loop by itself or install both apps for the custom Home screen.

For tool downloads, sideloading from existing APKs, and optional cleanup, see the [Android TV tools and reversible cleanup guide](ANDROID_TV_TOOLS_AND_CLEANUP.md).

| App | What it adds | Android package |
| --- | --- | --- |
| Raptee.HV TV | A remote-friendly Home screen with six bike variants, T30 and T30 Sport specifications, and Playlist Loop and YouTube shortcuts | `com.raptee.tv` |
| Playlist Loop | Full-screen playback of a saved YouTube playlist, with looping, video selection, volume, and mute controls | `com.raptee.tv.playlist` |

## 1. Prepare the TV and computer

- Use an Android TV or Google TV device that supports sideloading. The apps target Android TV and require Android 8.0 or newer and a current Android System WebView. Playlist playback requires an internet connection.
- Install JDK 17, Gradle 8.14.3, Android SDK Platform 36, and Android SDK Platform Tools. Set `ANDROID_HOME` to the SDK directory and add its `platform-tools` directory to your PATH so `adb` works.
- Use a TV you own or are allowed to manage. Custom Home selection depends on the TV firmware. Use the TV's app list if the device blocks changing Home.

## 2. Connect with ADB

For built-in wireless pairing, use Android TV 13 or newer and put the TV and computer on the same network. Enable **Developer options** and **Wireless debugging** on the TV, then open **Pair device with pairing code**. Use the IP address and pairing port shown in that dialog and enter the code when prompted. [Android ADB guide](https://developer.android.com/tools/adb#wireless)

```powershell
adb pair 192.0.2.10:37001
```

Close the pairing dialog and use the IP address and debugging port shown on the main **Wireless debugging** screen. Replace the example address and port below with the values from your TV. The pairing and debugging ports can be different.

```powershell
$tv = '192.0.2.10:37002'
adb connect $tv
adb devices -l
adb -s $tv shell getprop ro.product.model
```

Confirm that the expected TV appears with state `device`. On a model without built-in wireless pairing, use the manufacturer's supported debugging connection. For an authorized USB connection, use the serial shown by `adb devices -l` as `$tv`.

## 3. Build and install

Run these commands from PowerShell. The first build may download Gradle dependencies. Install Playlist Loop first so its shortcut works as soon as the new Home opens.

```powershell
git clone https://github.com/mrxdevs/raptee-tv-launcher.git
Set-Location raptee-tv-launcher
gradle :playlist:assembleDebug :launcher:assembleDebug

adb -s $tv install --no-incremental -r playlist/build/outputs/apk/debug/playlist-debug.apk
adb -s $tv install --no-incremental -r launcher/build/outputs/apk/debug/launcher-debug.apk
```

For Playlist Loop alone, build `:playlist:assembleDebug` and install only `playlist-debug.apk`. Launch **Playlist Loop** from the TV's apps list.

## 4. Set Raptee.HV TV as Home

If your TV offers a **Home app** setting, select **Raptee.HV TV** there. You can also use ADB on models that support the Home command. First record the current Home component so you can restore it later.

```powershell
$tvUser = (adb -s $tv shell am get-current-user).Trim()
adb -s $tv shell cmd package resolve-activity --brief --user $tvUser -a android.intent.action.MAIN -c android.intent.category.HOME
adb -s $tv shell cmd package set-home-activity --user $tvUser com.raptee.tv/.MainActivity
adb -s $tv shell input keyevent KEYCODE_HOME
```

Verify that pressing **Home** opens Raptee.HV TV. If setting Home fails, open Raptee.HV TV from the TV's app list.

![Raptee.HV TV Home with the bike carousel and the Playlist Loop and YouTube tiles](images/android-tv-home.png)

Press **OK** on a bike color or select **Explore** to check that its model specifications open.

![T30 Sport specifications with performance, warranty, charging, and cluster details](images/android-tv-specifications.png)

## 5. Configure Playlist Loop

1. Press **Home** and select the first tile, **Playlist Loop**.
2. Choose **Open playlist** or **Change playlist**. Enter a public or unlisted YouTube playlist link whose videos allow embedded playback.
3. Once playback begins, press **OK** or **Back** to open the queue. Use **Up**, **Down**, and **OK** to select a video and return to full screen. The volume and mute controls are available above the queue.
4. Reopen the app and confirm the same playlist starts again. Check that the last video returns to the first.

![Playlist Loop first-run screen with the Open playlist button focused](images/playlist-loop-setup.png)

You can also preconfigure a TV over ADB. Replace `YOUR_PLAYLIST_ID` with the value after `list=` in your playlist link.

```powershell
adb -s $tv shell am start -n com.raptee.tv.playlist/.PlaylistActivity --es playlist YOUR_PLAYLIST_ID
```

The playlist link, volume, and mute setting are saved on that TV. If a video cannot play in the embedded player, select another video or use **Open in YouTube** when offered. [YouTube embedded player documentation](https://developers.google.com/youtube/iframe_api_reference)

## Update an existing installation

From an existing clone, pull the latest source, rebuild, and repeat the install command from step 3 for each app you want to update.

```powershell
git pull --ff-only
gradle :playlist:assembleDebug :launcher:assembleDebug
```

The APK must use the same signing key as the installed copy. The default debug key is local to the build machine. Using the same key and `install -r` preserves the saved playlist and audio settings. If Android reports a signature mismatch, get an APK signed with the existing key before replacing the app. [Android app signing guide](https://developer.android.com/studio/publish/app-signing)

| Change | Where to edit |
| --- | --- |
| Bike variants, specs, and carousel timing | [Launcher logic](../raptee-tv/home.js) and [launcher assets](../raptee-tv/assets/) |
| Home layout and featured apps | [Home markup](../raptee-tv/index.html), [launcher logic](../raptee-tv/home.js), and [Android app shortcuts](../launcher/src/main/java/com/raptee/tv/MainActivity.java) |
| Playlist UI, playback, or audio | [Playlist app assets](../playlist/src/main/assets/) and [Android remote controls](../playlist/src/main/java/com/raptee/tv/playlist/PlaylistActivity.java) |
| APK version | [Launcher build settings](../launcher/build.gradle) or [Playlist Loop build settings](../playlist/build.gradle). Raise `versionCode` for each new build distributed as an update. |

After a change, test the Home button, the app shortcuts, D-pad video selection, and full-screen playback on the target TV. For audio changes, check both the volume indicator and the actual playback level.

## Restore the previous Home app

Select the previous Home app in TV settings, or replace `PREVIOUS_HOME_COMPONENT` below with the component recorded in step 4.

```powershell
adb -s $tv shell cmd package set-home-activity --user $tvUser PREVIOUS_HOME_COMPONENT
adb -s $tv shell input keyevent KEYCODE_HOME
```

Playlist Loop can still be opened from Android TV's apps list.
