# The size and cold-start baseline

What the plugin adds to an app, measured on the demo app and guarded from then on: the numbers are in `baseline.json`, the method is this page, the harness is the three scripts beside it.

## What is measured

| Number                     | How                                                                                                                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Binary size added, Android | the release APK of the demo, signed with the debug key, built with the plugin minus the same build without it, in bytes                                                                                  |
| Binary size added, iOS     | the Release simulator `App.app` — every file summed — built with the plugin minus the same build without it, in bytes                                                                                    |
| Cold start added, Android  | from the activity's start (`ActivityTaskManager: START` in logcat) to the web view's first paint, on the Pixel_10 emulator, as the median of nine cold launches with the plugin minus the median without |
| Cold start added, iOS      | from the launch call to the web view's first paint, on an iPhone simulator; the same medians                                                                                                             |

The first paint is the `[baseline] first paint` line both variants log on their first animation frame, read from the web view's console: logcat on Android, the process's stdout on iOS through `simctl launch --console-pty`, since a pipe would buffer it until the process exits.
Capacitor forwards that console only in debug builds, so the cold starts are measured on debug builds of both variants while the sizes are measured on release builds.
The "without" variant is the demo with the plugin, its Xcode phase and its Gradle line removed, and the screen's script swapped for the same screen with nothing behind it.
Both variants build offline: `measure-size.mjs` and `measure-cold-start.mjs` set `HOTCODEPUSH_OFFLINE=1` for the native builds, whose build step writes the resource file without a channel and, in the release build, creates no binary — a benchmark build is never shipped, needs no token on a runner and must not create a store build's binary from a machine that holds one.

## Where the bytes sit

On the current baseline the Android release APK grows by about 410 KB. The demo minifies its release build, the default since Capacitor 9.
About 181 KB of it is `classes.dex`: the plugin's code and the shared core's, plus OkHttp, which the demo does not carry itself.
About 133 KB of it is `libhotcodepush_bspatch.so`, the core's native library that applies a delta's patches, FreeBSD's bspatch and the decompression of bzip2 1.0.8, once for each of four ABIs, of which an app bundle delivers one. The APK stores these files uncompressed and aligns each to a 16 KB page, which adds about 46 KB of padding.
About 41 KB of it is the public-suffix list OkHttp brings.
The simulator app grows by about 2.3 MB. About 1.9 MB of it is `HotCodePushCore.framework` and about 0.4 MB is the plugin in the `App` binary. A simulator build is a two-slice fat binary, so a device build carries about half of that.

## Running it

```sh
npm run build && tarball=/tmp/$(npm pack --pack-destination /tmp)
node benchmarks/prepare-demo.mjs ../capacitor-live-updates-demo /tmp/baseline/with with "$tarball"
node benchmarks/prepare-demo.mjs ../capacitor-live-updates-demo /tmp/baseline/without without
node benchmarks/measure-size.mjs /tmp/baseline/with
node benchmarks/measure-size.mjs /tmp/baseline/without
node benchmarks/measure-cold-start.mjs /tmp/baseline/with --android emulator-5554 --ios <udid> --runs 9
node benchmarks/measure-cold-start.mjs /tmp/baseline/without --android emulator-5554 --ios <udid> --runs 9
```

Start the Android emulator headless, `emulator -avd Pixel_10 -no-window -gpu host`: macOS drops a windowed emulator to background priority within minutes, which inflates the load average and every cold start with it. Before each variant, press HOME and force-stop the app, so a reinstall does not relaunch it on its own. Wait until the machine is quiet after the builds and the emulator's start, and measure each variant twice: two medians far apart mean the machine was busy. The baseline takes the second round.

The demo is `hotcodepush-team/capacitor-live-updates-demo` at the commit `baseline.json` names; a new baseline names the commit it was measured against.

## The guard

`baseline.yml` runs on every pull request to `main`: it checks the demo out at the pinned commit, packs the plugin from the pull request, prepares the "with" variant, rebuilds both sizes and fails when either grew more than 10 % over the committed number; the sizes land in the job summary. Sizes are deterministic on a runner, cold starts are not — an emulator's timing on a shared runner is noise — so the cold-start check runs locally by script, and a change that could move it reruns the script and commits the new numbers with its reason.

The same harness later measures the competitors for `/benchmarks`.
