# Copy-and-paste Android TV setup prompt

Use this prompt with a coding agent that can run commands on your computer. Attach your own UI reference and assets, replace the example fields, and paste the whole block. The reference can be a Figma link, screenshots, or the [launcher screenshots in this repository](ANDROID_TV_SETUP.md#4-set-rapteehv-tv-as-home).

## Prompt

```text
Set up my Android TV using https://github.com/mrxdevs/raptee-tv-launcher.

My target device serial or wireless debugging address is <TV_SERIAL>.
My Home screen design is <FIGMA_LINK_OR_ATTACHED_SCREENSHOTS_AND_ASSETS>.
My YouTube playlist is <PLAYLIST_URL_OR_ENTER_ON_TV>.
For optional device cleanup, use <NONE_OR_LIST_OF_APPS_I_WANT_REVIEWED>.

Follow these steps in order. Work on the one TV I identified.

1. Set up the development tools.
   Read docs/ANDROID_TV_TOOLS_AND_CLEANUP.md and docs/ANDROID_TV_SETUP.md.
   Check Git, ADB, JDK 17, Gradle 8.14.x, and Android SDK Platform 36.
   Install missing tools from the official sources in the guides. Verify the tools
   from the same terminal that will run the build. For wireless ADB, get the
   pairing port when pairing is needed and the debugging port for connecting.
   Confirm the model and Android version, then address that serial with adb -s.

2. Record the starting state and prepare cleanup.
   Record the active Android user, current Home component, and installed and
   disabled packages for this TV. Keep this record local with the restore steps.
   For the custom launcher, use shortcut filtering to hide other apps. Keep those
   apps installed on the TV.
   If I request device-level cleanup, match each named app to its exact package.
   Show me what it does and how to restore it before changing it. Disable only
   approved optional packages for the current user, one at a time, and record
   the corresponding enable command. Keep the built-in launcher, settings,
   networking, WebView, inputs, and remote or accessibility services available.

3. Implement the Home screen from my UI reference.
   Use the supplied layout, colors, type, and assets in raptee-tv/index.html,
   raptee-tv/home.css, and raptee-tv/home.js. Reuse the existing launcher
   module and native TV integrations. Use the repository UI as the starting
   point if I have supplied no separate design.
   Check the layout at TV size and make every visible control reachable with the
   D-pad. Preserve the carousel, both bike specification panels, the Inputs
   screen, and the TV settings shortcuts where the design includes them.

4. Wire up the two app shortcuts and Playlist Loop.
   In Home and the launcher's Apps screen, show exactly Playlist Loop and
   YouTube. Place Playlist Loop first, in the former Netflix position, and
   YouTube second. Hide Netflix, Prime Video, and all other shortcuts in those
   two views. Use the existing Android launch integration for com.raptee.tv.playlist
   and com.google.android.youtube.tv.
   Use the separate playlist/ Android app for Playlist Loop. Use the YouTube
   IFrame Player API and load my public or unlisted playlist on the TV. If I
   selected ENTER_ON_TV, leave the Open playlist screen ready for me. Save the
   link on the TV. Start playback full screen and loop back to the first video
   after the last one. OK or Back should show the queue and volume controls.
   Selecting a video should return to full screen. Verify volume up/down and
   mute/unmute. Use the installed Android TV YouTube app for the YouTube tile.

5. Build, sideload, and verify before changing Home.
   Build with gradle :playlist:assembleDebug :launcher:assembleDebug.
   Install or update Playlist Loop first, then Raptee.HV TV, using the paths and
   signing guidance in the installation guide. Open both apps and confirm they
   work before setting Raptee.HV TV as the default Home through the TV settings
   or the documented ADB command. Verify that the Home key opens it. If the
   firmware blocks changing Home, keep the built-in launcher available and
   report how to open Raptee.HV TV from the TV's app list.

6. Finish with checks and rollback.
   On the target TV, check D-pad focus, Home, the two app shortcuts, saved
   playlist playback, video selection, volume, mute, and end-to-start looping.
   Test volume or looping using the actual player when the playlist is available.
   Report which checks passed and which are pending. Include the APK paths,
   how to restore the original Home component, and how to re-enable each
   optional package changed during cleanup. Keep pairing codes, device
   addresses, and private playlist links out of shared screenshots and commits.
```

## References for the agent

- [Tools, package inventory, and reversible cleanup](ANDROID_TV_TOOLS_AND_CLEANUP.md)
- [Build, install, configure, and restore Home](ANDROID_TV_SETUP.md)
- [Home screen markup and controls](../raptee-tv/index.html), [launcher logic](../raptee-tv/home.js), and [native Android app shortcuts](../launcher/src/main/java/com/raptee/tv/MainActivity.java)
- [Playlist Loop UI and controls](../playlist/src/main/assets/) and [YouTube IFrame Player documentation](https://developers.google.com/youtube/iframe_api_reference)
