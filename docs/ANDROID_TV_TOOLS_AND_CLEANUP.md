# Android TV tools, APK loading, and reversible cleanup

Use this guide to set up the computer, load the Raptee apps onto a TV, and optionally disable individual apps you no longer use. The inventory-first approach and the idea of testing a new launcher before selecting it come from Kazi Rifat Rahaman’s [Android TV customization walkthrough](https://medium.com/@iamkazirifat/how-i-debloated-my-android-tv-and-built-my-own-home-screen-with-2-claude-prompts-1c50e7fbfcf4).

## 1. Download and load the tools

| Task | Tools |
| --- | --- |
| Inspect the TV or install APKs you already have | [Android SDK Platform Tools](https://developer.android.com/tools/releases/platform-tools), which includes `adb` |
| Build APKs from this repository | [JDK 17](https://adoptium.net/temurin/releases/?version=17), [Gradle 8.14.x](https://docs.gradle.org/current/userguide/installation.html), and [Android SDK Platform 36](https://developer.android.com/studio/intro/update#sdk-manager) |

Android Studio’s **Tools → SDK Manager** can install Platform Tools and Android SDK Platform 36. For a standalone setup, download Platform Tools from Google and extract the entire archive so the executable and its companion files stay together. [Google’s tool downloads and setup](https://developer.android.com/tools/releases/platform-tools)

On Windows, PowerShell users can also install ADB with WinGet and then open a new terminal. [WinGet Platform Tools package](https://github.com/microsoft/winget-pkgs/tree/master/manifests/g/Google/PlatformTools)

```powershell
winget install --id Google.PlatformTools --exact --source winget
adb version
```

If PowerShell cannot find `adb`, add the extracted `platform-tools` directory to PATH or invoke `adb.exe` by its full path. When building from source, also set `JAVA_HOME` to the JDK directory and `ANDROID_HOME` to the Android SDK directory. Verify the build tools from the same terminal you will use.

```powershell
java -version
gradle --version
```

## 2. Connect and record the TV’s current setup

Follow the [ADB connection steps in the installation guide](ANDROID_TV_SETUP.md#2-connect-with-adb). Set `$tv` to the exact serial shown for your TV in `adb devices -l`, then run these read-only commands.

```powershell
adb -s $tv shell getprop ro.product.model
adb -s $tv shell getprop ro.build.version.release
$tvUser = (adb -s $tv shell am get-current-user).Trim()
adb -s $tv shell cmd package resolve-activity --brief --user $tvUser -a android.intent.action.MAIN -c android.intent.category.HOME
adb -s $tv shell pm list packages --user $tvUser -3
adb -s $tv shell pm list packages --user $tvUser -s
adb -s $tv shell pm list packages --user $tvUser -d
```

Save the original Home component and any package IDs you plan to change in a local note. The three lists show third-party, system, and disabled packages respectively. Identify an app on your own TV before changing its package. [ADB package manager reference](https://developer.android.com/tools/adb#pm)

## 3. Load the APKs

From the repository root, build both apps and install Playlist Loop first so its Home shortcut is ready.

```powershell
gradle :playlist:assembleDebug :launcher:assembleDebug
adb -s $tv install --no-incremental -r playlist/build/outputs/apk/debug/playlist-debug.apk
adb -s $tv install --no-incremental -r launcher/build/outputs/apk/debug/launcher-debug.apk
```

If you already have APKs from a trusted build, use their paths in the two install commands. Open both apps from the TV’s app list, test the remote, then follow the [Home setup](ANDROID_TV_SETUP.md#4-set-rapteehv-tv-as-home) and [playlist configuration](ANDROID_TV_SETUP.md#5-configure-playlist-loop) steps. If the firmware blocks changing Home, launch Raptee.HV TV from the TV’s app list and keep the built-in launcher available for recovery.

![Raptee.HV TV Home with Playlist Loop and YouTube shortcuts](images/android-tv-home.png)

![Playlist Loop setup screen where you can open your first playlist](images/playlist-loop-setup.png)

## 4. Disable and restore an optional app

You can use both Raptee apps without cleaning up system packages. If you want to remove an unused app from your Android TV app list, review its exact package and disable one package at a time. Keep Home, Settings, remote and Bluetooth support, inputs, networking, updates, accessibility, WebView, and any apps or voice features you use enabled.

Replace `com.example.optionalapp` with the exact package ID of an app you identified and want to disable for the current user.

```powershell
$package = 'com.example.optionalapp'
adb -s $tv shell pm list packages --user $tvUser -e $package
adb -s $tv shell pm disable-user --user $tvUser $package
adb -s $tv shell pm list packages --user $tvUser -d $package
```

After each change, check Home, the remote, settings, and playback. Check HDMI and voice control if you use them. Keep a list of each package you disabled so you can restore the same set. [ADB package manager reference](https://developer.android.com/tools/adb#pm)

To restore an app you disabled, set `$package` to its exact ID and run the following. To switch Home back as well, follow [Restore the previous Home app](ANDROID_TV_SETUP.md#restore-the-previous-home-app).

```powershell
adb -s $tv shell pm enable --user $tvUser $package
adb -s $tv shell pm list packages --user $tvUser -e $package
```

## Optional prompts for a coding assistant

For the full setup in one prompt, see the [coding-agent playbook](CODING_AGENT_PLAYBOOK.md).

These prompts are written for this repo. Replace the placeholder with your own device serial.

### Inventory first

> Inspect my Android TV over ADB using the device serial `TV_SERIAL`. Report the TV model, Android version, active Home component, and installed packages. Create a table showing each candidate app’s purpose and why disabling it could affect normal TV use. Stop after the inventory so I can choose any package changes myself. For each app I choose, show the matching enable command.

### Build, sideload, and verify

> Follow the installation guide in this repository to build Playlist Loop and Raptee.HV TV. Target only `TV_SERIAL` and install Playlist Loop first. Record the current Home component. Verify app launch and remote navigation before changing the default Home app, then verify Home, playlist selection, full-screen looping, and audio controls. Show me how to restore my previous Home app.
