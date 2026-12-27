# Device Check

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-device-check/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-device-check/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-device-check/)

[日本語版 README](README.ja.md)

Check your camera, microphone, speakers, display, keyboard, pointer or touchscreen, gamepad and motion sensors in your browser.

## 🚀 Live demo

### [Open Device Check on GitHub Pages](https://ttomohisa.github.io/htmlapps-device-check/)

No installation or account is required. Open the app, choose a test, and interact with the device you want to check.

[![Device Check screenshot](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-device-check/)

The preview uses a generated test pattern, not a camera recording. [See the phone layout](assets/screenshot-mobile.png).

## Features

- **Run a quick pre-call check** — Step through camera, microphone, and speaker checks before a meeting. Restarting the guide requires new results and does not reuse earlier passes. On phones, the guide remains visible on the Camera & Audio tab while a check is active. Only verified steps count toward the result; missing or failed checks are reported as incomplete. Hide the guide when you do not need it; that display preference is remembered locally.
- **Inspect camera and microphone behavior** — Preview the selected camera and see reported resolution, FPS, facing mode, microphone level, waveform, peak, rolling noise floor, channel levels, and audio settings. A microphone is not marked checked just because access succeeds: speak and choose whether the meter responded.
- **Test speakers by channel** — Play locally generated center, left, and right tones and record whether each output was audible. Repeated taps replace the previous tone; left/right playback is disabled with an explanation if no stereo-routing API is available.
- **Check display behavior full-screen** — Use solid colors, gradients, gray steps, checkerboards, 1 px lines, RGB ramps, image-retention patterns, and motion tests for visual inspection. Confirm Looks OK or Issue noticed after viewing a pattern; closing without an answer keeps the previous result.
- **Check keyboard and touch input in real time** — See `key`, `code`, modifiers, simultaneous key presses, a visual key map, pointer coordinates, pressure, pointer type, and observed multi-touch count.
- **Inspect gamepads and motion sensors** — View buttons and axes live, try weak/strong haptics on supported controllers, and inspect orientation or motion values where available.
- **See browser capability support** — Review availability for related APIs such as WebGL, WebGPU, WebCodecs, MediaRecorder, Gamepad, and sensor APIs.
- **Use it on desktop or mobile** — Desktop keeps the full scrolling workspace; smartphones use a fixed four-tab bottom navigation that switches between Overview, Camera & Audio, Input, and Display & Device pages.

## Quick start

### Use the web demo

Just [open the demo](https://ttomohisa.github.io/htmlapps-device-check/) in a current browser.

Camera, microphone, fullscreen, and motion APIs may require HTTPS and explicit browser permission. The GitHub Pages build provides the secure context needed by most browsers.

### Use the standalone HTML

1. Download [device-check.html](device-check.html) from this repository, or choose the readable or self-extracting HTML from [Releases](https://github.com/ttomohisa/htmlapps-device-check/releases).
2. Open it in a current Chromium-based browser, Firefox, or Safari.
3. If a browser restricts a device API under `file://`, use the GitHub Pages version instead.

No Python, Node.js, or local web server is required to use the generated HTML.

## Usage

### Help

Open **?** in the upper-right corner for instructions and limitations. Expand **About this app** at the end for the version, UTC build time and full MIT license. Use Close, Esc or the backdrop to return. The desktop footer also shows the version and license. Its GitHub link opens the source repository only when you follow it.

### Quick pre-call check

1. Select **Start quick check**. This does not request camera or microphone access.
2. Start the camera, inspect the preview and select **Next**.
3. Start the microphone and speak. Choose **It responded** or **No response**, then select **Next**.
4. Play the speaker tones at a comfortable volume, choose whether you heard them, then select **Finish**.

Only verified steps count. **Restart** starts a new 0/3 check. On short screens, scroll back to the guide to change steps.

**Select Stop both at the top when you finish.** If only the camera or microphone is on or starting, the button reads **Stop**. You can still stop just one input in its own test. Stop motion separately.

The header shows which inputs this page is starting or using. Switching tabs, hiding the guide or selecting Finish does not stop them. **Checked** is a result, so it stays in the summary after you stop.

### If the camera or microphone will not start

- **Permission not granted:** Check the site settings in your browser and your OS privacy settings.
- **Device not found or input ended:** Check power and connections, then select the device again. Check access settings if the input ended unexpectedly.
- **Input unavailable:** Check whether another app is using it and check the connection. An unreadable input does not prove it is busy.
- **Unavailable on this page:** Open the HTTPS version directly. If the browser lacks a required feature, try another browser.

### Copy test results

In the device summary (Overview on phones), select **Copy results…** to preview the eight test statuses and the checked count. Select **Copy** to put the displayed snapshot on your clipboard. If clipboard access is unavailable, select and copy the text manually. Close and reopen the preview to see updated results.

The snapshot excludes device names and IDs, keystrokes, sensor readings, audio, video, browser and OS details. The app never reads the clipboard or sends the results. Copied text may remain on your system clipboard or in clipboard history after you close the page.

### Individual tests

The main screen provides dedicated tests for:

| Test | What you can check |
| --- | --- |
| Camera | Preview, selected device, resolution, FPS, facing mode |
| Microphone | Input level, waveform, peak, noise floor, left/right levels, sample rate, processing settings |
| Speakers | Center / left / right locally generated tones |
| Display | Solid colors, gradients, gray steps, checkerboard, fine lines, RGB ramps, retention pattern, motion |
| Keyboard | `key`, `code`, modifiers, visual key map, simultaneous-key count |
| Pointer / Touch | Mouse, pen, touch position, pressure, active pointers, observed multi-touch count |
| Gamepad | Buttons, axes, connected controller data, supported vibration tests |
| Motion | Device orientation and motion values when exposed by the browser |

The device summary at the top counts only tests verified as passed during the current session. Warnings and denied permissions do not count as confirmed passes.

### Display test notes

Display patterns are visual checks, not color calibration. Full-screen mode makes dead-pixel, banding, line, retention, and motion inspection easier, but the results still depend on the display, browser rendering, scaling, and your own visual judgment. Select **Looks OK** or **Issue noticed** to record a result; closing a pattern without a choice does not mark it checked. The 60fps reference uses elapsed time rather than assuming a specific display refresh rate.

### Keyboard and multi-touch checks

For keyboards, hold multiple keys together to observe the maximum simultaneous keys detected by the browser. This can help expose ghosting or rollover limitations, but browser/OS behavior may affect the result.

Press Tab / Shift+Tab to leave the test area. **Clear keyboard results** removes only the keyboard history, current key, and unique / simultaneous-key counts, then marks the keyboard as Not checked. Other results and active tests stay as they are. Focus stays on the clear button; return to the test area to start a fresh check.

For touch screens, place multiple fingers on the test area at once. Device Check shows both the browser-reported `navigator.maxTouchPoints` value and the maximum number of simultaneous contacts actually observed during the session.

## Publish with GitHub Pages

The repository includes a workflow that builds the standalone HTML and deploys it to GitHub Pages automatically.

1. Push the repository to GitHub as `htmlapps-device-check`.
2. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Push to `main`, or manually run the Pages deployment workflow from the Actions tab.
4. After a successful deployment, the app is available at `https://ttomohisa.github.io/htmlapps-device-check/`.

The generated deployment artifact is `dist/index.html`.

### Automatic version tags and GitHub Releases

After a merge to `main`, `.github/workflows/release.yml` checks `app.config.json` for a stable version (for example, `1.1.0`). If `v1.1.0` does not exist, it builds and verifies the standalone HTML, then creates the `v1.1.0` tag at the validated main commit and publishes a GitHub Release with two downloads: `device-check.html` and `device-check.self-extract.html`.

If a Release already exists for that version, the workflow skips it. If a tag exists but a Release is missing, the workflow stops rather than moving or reusing a possibly unrelated tag. Bump `app.config.json` for each new release. GitHub Actions and its `contents: write` permission must be enabled. This workflow does not merge pull requests or update the separate Browser Kitty site repository.

## Development and build layout

```text
.
├─ src/index.template.html        # Application source template
├─ assets/
│  ├─ favicon.svg                 # App icon asset
│  ├─ screenshot.png              # Desktop screenshot
│  ├─ screenshot-en.png           # English desktop screenshot
│  └─ screenshot-mobile.png       # Mobile screenshot
├─ app.config.json                # App metadata
├─ dependencies.json              # Runtime dependency manifest
├─ build-standalone.bat           # Windows build entry point
├─ build-standalone.ps1           # Standalone HTML builder
├─ scripts/                       # Repository/build verification scripts
├─ dist/
│  ├─ index.html                  # Generated standalone app
│  └─ index.self-extract.html     # Gzip self-extracting distribution
└─ .github/workflows/
   ├─ build-standalone.yml        # Build validation
   ├─ deploy-pages.yml            # GitHub Pages deployment
   └─ release.yml                 # Verified main -> version tag + GitHub Release
```

### Build locally on Windows

```bat
build-standalone.bat
```

Edit `src/index.template.html`; do not edit generated files in `dist/` directly.

The build also produces manifests and size reports used by the template verification workflow.

After intentional source edits, build with `./build-standalone.ps1`, copy `dist/index.html` to `device-check.html`, and run `./scripts/check-repository.ps1`. The check requires Node.js for synthetic media lifecycle, recovery hints, copy privacy, keyboard-result, release-parity, header-language, and Help modal regressions; it rejects a stale root download. Help CSS/copy contracts also run against the readable release, root download, and decoded self-extract release. These tests use controlled promises, simulated media resources, a synthetic DOM, and static contracts, never real devices or permissions. See [Offline verification](VERIFY_OFFLINE.md) for the additional browser and keyboard checks.

## Runtime behavior

Camera and microphone access starts only when you start the corresponding test. If the selected input raises an `OverconstrainedError`, the app retries once with the default input of the same type.

While an input is starting you can stop it or switch devices. A permission prompt may stay open, but late results after Stop or page exit are released without activating capture. Restarting an input or losing it unexpectedly removes the previous pass from the active guide. An intentional Stop preserves a completed result.

Switching languages updates the default input, unnamed device labels and live mono/stereo readout without changing the selected device or starting another capture.

If preview playback or microphone audio setup fails, resources are released and Start lets you retry. Web Audio support is checked before microphone permission is requested. If only the device list fails, the current input stays active and stoppable, with a retry hint.

Video and audio are not recorded. The page uses a CSP with `connect-src 'none'`. There are no analytics, remote fonts, CDN scripts or runtime network requests. The app stores only the language and guide visibility preferences, not diagnostic results or tab state.

## Limitations

- Browser APIs cannot directly diagnose an OS driver problem or confirm a physical hardware failure.
- Permission denial can make a working camera, microphone, or sensor appear unavailable.
- Some device APIs require HTTPS and may be unavailable when `dist/index.html` is opened directly with `file://`.
- Browsers cannot automatically determine whether a speaker tone was physically audible, so speaker results require user confirmation.
- Display tests are visual inspection tools and are not a substitute for a colorimeter or professional display calibration.
- Gamepad haptics vary by browser, controller, connection method, and operating system. Gamepads are counted as checked only after a button press or meaningful stick movement; blocked Gamepad APIs cannot prevent other tests from loading. If the browser restores this page from its back/forward cache, connected gamepad polling resumes automatically; a disconnected controller is no longer displayed as active.
- Motion and orientation APIs are restricted or require an extra permission gesture on some mobile browsers. Device Check requests both available iOS sensor permissions in the original user gesture; Stop invalidates an outstanding request even if the browser prompt remains open.
- Keyboard ghosting and rollover results may be affected by browser and OS key handling.
- Network speed testing is intentionally not included.

## Dependencies

Device Check currently has **no third-party runtime library dependencies**. The diagnostic UI uses standard browser APIs and locally generated audio/visual test signals.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [docs/DEPENDENCIES.md](docs/DEPENDENCIES.md) for repository dependency notes.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance.

## License

Copyright © 2026 ttomohisa

Licensed under the [MIT License](LICENSE).

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard.

## v1.1.1

The microphone meter now exposes its name and current input level to assistive technology.
