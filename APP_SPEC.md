# APP_SPEC.md — Device Check

## 1. Product identity

- **Name:** Device Check
- **One-sentence purpose:** Check common device inputs, outputs, and browser hardware APIs from one privacy-friendly page.
- **Primary users:** People troubleshooting a PC, smartphone, tablet, browser, meeting setup, controller, or newly purchased device.
- **Release artifacts:** `dist/index.html` and `dist/index.self-extract.html`

## 2. Problem and outcome

Device troubleshooting is usually split across separate camera, microphone, speaker, keyboard, screen, touch, gamepad, and sensor websites. Device Check brings the common checks into one page while keeping captured media and input values inside the browser.

In one session, a user can:

- confirm that a camera produces video and inspect the reported resolution / FPS;
- run a guided pre-call sequence for camera, microphone, and speakers;
- confirm microphone activity and inspect waveform, peak, noise floor, stereo balance, and audio settings; do not mark this test passed until the user confirms that the meter reacted;
- play left / center / right speaker test tones and record a manual result; replace overlapping tones and refuse mislabeled channel playback when the browser has no stereo routing;
- inspect a display with solid colors, gray steps, checker/fine-line/RGB patterns, image-retention check, and 60/120Hz motion comparison;
- inspect keyboard `key`, `code`, modifiers, simultaneous presses, and Ghosting / N-key rollover behavior;
- inspect mouse / pen / touch coordinates, pressure, and observed simultaneous touch count;
- inspect gamepad buttons, axes, and haptics where supported;
- inspect orientation and acceleration sensors where available;
- view support for related browser APIs.

A local single-HTML implementation is useful because no captured media needs to be uploaded and the tool can be kept as a portable troubleshooting file.

## 3. Core user flow

1. Open the page locally or through GitHub Pages.
2. Review browser, platform, screen, and touch summary information.
3. For a meeting setup, start the guided pre-call quick check, hide/restore that guide as needed, or choose a test. Desktop uses the eight shortcut cards; smartphones use the fixed four-tab bottom navigation.
4. For permission-gated tests, explicitly press Start and respond to the browser permission prompt.
5. Interact with the device and inspect live values.
6. Repeat for other tests; the summary shows how many tests have been checked.
7. Check the header for camera and microphone activity. Stop both together, or stop each input and motion independently. Leaving the page releases input tracks.
8. Optionally review a snapshot in the device summary, then copy only the eight test statuses and checked count.

## 4. Functional requirements

### Camera
- Start only after user action.
- Request only video permission.
- Preview locally with `playsinline`.
- Show reported resolution, frame rate, and facing mode where exposed.
- Populate available cameras after permission reveals device labels.
- Allow switching devices and stopping the stream.

### Microphone
- Start only after user action.
- Request only audio permission.
- Do not record audio.
- Show a live RMS-based input level meter and waveform.
- Estimate current dB, peak level, and a rolling noise floor.
- Show left/right channel levels when stereo input is exposed.
- Show sample rate, channel count, and echo-cancellation setting where exposed.
- Populate available microphones after permission reveals device labels.
- Allow switching devices and stopping the stream / audio context.
- After device enumeration, changing languages updates the default option, numbered fallback names and mono/stereo label without changing the selected input, replacing a real device name or requesting access again.

### Capture lifecycle and recovery
- Camera and microphone requests have independent generations and operation-owned resources.
- Stop, replacement, device selection changes, and page exit invalidate pending acquisition, default-device fallback, playback, audio setup, and device-list results.
- Stop is enabled immediately while starting; Start is disabled during the pending attempt. An obsolete stream that arrives later is stopped without attaching it.
- Stop releases tracks, the camera preview source, microphone graph nodes, AudioContext, and animation frames. Current input termination also releases resources and offers retry; stale termination cannot interrupt a newer session. Unexpected camera/microphone track termination removes a previously successful step from the active guided quick-check count; intentional Stop preserves it.
- Check Web Audio availability before requesting microphone access. Rejected playback or audio startup must not count as a successful check.
- Device-list failure is recoverable when capture is working: preserve capture and Stop, with a localized warning and retry hint.
- Localized pending, stopped, input-ended, and failure hints survive language changes. Checked records a completed session result and is separate from current capture activity.
- Stop cancels application ownership of the request, but cannot guarantee dismissal of the browser's permission prompt.
- Show a compact indicator in the sticky header for each pending or acquired input, independently of test status. Show an input as on as soon as its track is acquired, even if preview playback, audio setup or enumeration is pending. Hide the bar only when neither operation is owned. It describes this page, not other apps or browser tabs.
- Switching app tabs, advancing, hiding, restarting or finishing the guide does not acquire or stop media. Stop both cancels both outstanding operations and releases active tracks. Stop with one active input affects only that input. Per-test controls remain available. Do not change other test results, inactive recovery hints or sensor monitoring.
- An intentional Stop retains completed results. Beginning another attempt removes the previous guided pass for that input, including while a new permission prompt is pending.
- Give localized recovery steps based on the failed operation: browser or OS permission, page policy, missing or disconnected input, unsuitable constraints, unreadable input, unsupported APIs, insecure context, or a general retry. Do not identify another app as the definite cause of an unreadable input. Do not expose raw exception text or treat a playback or audio-setup rejection as a denied capture permission.
- When an exact input constraint fails with `OverconstrainedError`, retry once with the default input of the same type only if the original request is still current.

### Speaker
- Generate a short local Web Audio sine tone.
- Allow center, left, and right pan tests where stereo panning is available.
- Expose a conservative volume slider.
- Require the user to mark whether sound was heard; do not pretend to detect acoustic output automatically.

### Display
- Provide black, white, red, green, blue, continuous gradient, 16-step gray, checkerboard, 1px fine-line, and RGB gradient patterns.
- Provide an image-retention flow that switches from a high-contrast pattern to neutral gray.
- Provide a motion comparison with a 60fps reference driven by elapsed-time frame indices, not a minimum per-callback interval, and a display-refresh animation including a requestAnimationFrame-based refresh estimate.
- Open the selected pattern in a full-viewport overlay and request Fullscreen when available. Mark the test as checking until the user chooses Looks OK / Issue noticed; closing without a choice preserves the prior result. Browser-initiated fullscreen exits must also close the overlay.
- Exit with the on-screen close control or Escape.

### Keyboard
- Capture key events only while the dedicated test area is focused.
- Display `key`, `code`, Shift/Ctrl/Alt/Meta state, unique key count, and a short recent-key history.
- Maintain a visual keyboard map and highlight currently held keys.
- Show current and maximum simultaneous held-key counts for Ghosting / N-key rollover checks.
- Prevent test keystrokes from triggering unrelated page actions while the test area is focused, except Tab / Shift+Tab, which retain normal forward / reverse focus navigation. Tab may be recorded before focus leaves.
- Provide a native **Clear keyboard results** button after and outside the test area. It clears only the keyboard history, current key/code, unique/held keys, modifiers, current/maximum simultaneous counts, and keyboard status, then updates the summary.
- Clearing returns the keyboard to untested without changing other test results or active resources. Focus remains on the enabled clear button; starting another session requires explicitly returning to the test area. Repeated or empty clears are safe.

### Pointer / touch
- Use Pointer Events.
- Display pointer type, x/y position, pressure, `navigator.maxTouchPoints`, current active touches, and the maximum simultaneous touch count observed during the session. Update mouse and pen hover coordinates without requiring a button press.
- Support simultaneous touch pointers visually with separate markers.
- Use `touch-action: none` only inside the dedicated test surface.

### Gamepad
- Use the Gamepad API without external libraries. Handle security/policy exceptions without interrupting app initialization, and distinguish a connected gamepad from one with verified button/axis activity.
- Explain that some browsers expose controllers only after a button interaction.
- Display controller identifier, all buttons, pressed state, and axes. Preserve polling when another controller remains connected after one disconnects. Restore polling on a persisted `pageshow` (back/forward cache) without creating duplicate loops, and show a warning if the previously connected controller has disappeared.
- Detect `vibrationActuator` / `hapticActuators` where exposed and provide weak and strong rumble tests.

### Motion sensors
- Support Device Orientation and Device Motion where available.
- Request iOS-style permission only from a Start button when `requestPermission()` exists.
- Show alpha/beta/gamma and acceleration including gravity when exposed. Request all permission-gated sensor APIs within the original click activation; Stop and page exit invalidate pending permissions, callbacks, timers, and listeners.
- Allow stopping listeners.

### Copying results
- Copy results… in the device summary opens a native, keyboard-accessible dialog with a read-only snapshot, not a live feed. Opening or dismissing it never writes to the clipboard. Escape, backdrop and Close dismiss it.
- Use only the eight fixed test names and their five localized state labels, plus the app name and confirmed count. Never derive this text from DOM contents, device metadata, error strings, API support flags or raw measurements.
- Only the Copy button calls `navigator.clipboard.writeText`. A missing or rejected write selects the preview and offers manual copy without claiming success. A delayed response must not affect a later preview. Reopening takes a fresh snapshot.
- No clipboard reads, network communication, result storage or automatic sharing. Copied text is controlled by the user’s operating system and may outlive the page.

### Capability summary
- Show support for getUserMedia, Web Audio, Pointer Events, Gamepad, Device Motion, WebGL, WebGPU, MediaRecorder, WebCodecs, Clipboard, Fullscreen, and Vibration.

### Quick diagnosis
- Offer an optional guided pre-call flow for camera → microphone → speakers. Keep its progress controls available in the mobile Camera & Audio view while the guide is active, and report incomplete checks without success messaging. Repeated runs count only results confirmed after the new run begins.
- Never request camera or microphone permission automatically when the flow starts; the user must explicitly press each device Start button.
- Keep the guide in the Overview and Camera & Audio views while active and allow direct step navigation. Mark the current step with aria-current="step". Make Next / Finish the primary action during a run; Restart stays available. Let the guide scroll with the page at 430px high or less, or up to 520px high with the activity bar present. Keep the active guide compact on short phones. Position jumps and focused controls below the actual header and pinned guide, above mobile navigation.

### Shared UX
- Japanese / English UI in the same HTML. The header shows `EN` in Japanese and `JA` in English, with localized target-language accessible names / tooltips and localized Help / close controls. Use the app name as the only H1. Place one short lead below the header, beside the desktop local-processing badge. Hide the tagline at 600px and below and the informational footer and badge at 820px and below; keep the language / Help buttons and four navigation tabs available.
- Light mode only.
- No runtime network requests.
- Help dialog explains permissions, secure-context limitations, speaker-test limitation, and privacy.
- While the native Help modal is open, lock background scrolling on both the document root and body. Keep the existing bounded dialog shell and independently scrolling Help content; Close, Escape, and backdrop dismissal retain their native behavior.
- Test status states: untested, checking, checked, needs attention, unsupported. The summary pass count includes only confirmed checks, not warnings or blocked tests.
- No test result persistence; only language and quick-check visibility preferences may use localStorage.

## 5. Data and privacy

- Camera frames stay in the local `<video>` preview.
- Microphone samples are used only for a live level calculation and are not recorded.
- Keyboard, pointer, gamepad, and sensor values stay in page memory.
- No user test data is sent over the network.
- CSP keeps `connect-src 'none'`.
- No analytics, telemetry, login, cloud storage, or remote font.

## 6. Non-goals

- Hardware certification or benchmark scoring.
- Automated speaker acoustic verification.
- Network speed, latency, or WebRTC connectivity testing, because the default app intentionally performs no network requests.
- Persistent diagnostic history.
- OS-level driver inspection unavailable to the browser sandbox.
- Exact physical display calibration.

## 7. UX and accessibility

- Mobile-first responsive layout from 320px upward. Phone controls have at least 44px tap targets. English navigation labels can wrap rather than truncate.
- At 600px and below, use a fixed four-tab bottom navigation and show only the selected page group: Overview, Camera & Audio, Input, or Display & Device. Desktop keeps the continuous single-page layout.
- Test cards are real buttons and detailed sections have headings.
- Keyboard test captures input only when its focusable test area is active.
- Visible focus indicators are required.
- Status changes have both text and color; color is never the only signal.
- Permission errors are described without claiming hardware failure.
- Fullscreen display overlay provides an explicit close control and exits with Escape.
- Motion respects `prefers-reduced-motion`. Sensor values are reset when starting another session so prior readings are not mistaken for new samples.
- Camera preview uses `playsinline` for smartphones, and the idle placeholder is centered over the video box without occupying a separate grid row.

## 8. Performance expectations

- Initial UI is interactive without network access.
- No heavy dependencies or model loading.
- Camera and microphone processing should remain smooth on typical current mobile devices.
- Gamepad, microphone, and display-motion animation loops stop or are released when their resources are no longer needed or the page exits.

## 9. Browser target

Current stable Chromium, Firefox, and Safari on desktop and mobile where the corresponding Web APIs are supported.

Direct `file://` opening is required for the application shell and non-permission tests. Some browsers restrict camera, microphone, fullscreen, or motion APIs to secure contexts; the UI and help must state this and users can use the GitHub Pages HTTPS build when needed.

## 10. Acceptance criteria

- The repository remains template-compatible and dependency-free by default.
- `src/index.template.html` contains exactly one each of the three build placeholders.
- `build-standalone.ps1` can generate readable and self-extracting HTML on the template's supported Windows environment.
- Generated HTML contains no external runtime script, stylesheet, font, iframe, or network API call.
- CSP includes `connect-src 'none'`.
- All eight test sections are reachable and usable at 360px width.
- Camera and microphone are never requested on initial page load.
- Per-input and joint Stop actions release all owned tracks. Exercise a mixed live/pending pair across tab changes and guide completion. Resolve access late and check track cleanup, the preview, audio graph, meter, score and lack of automatic restart.
- Verify permission denial, missing, ended and unreadable devices, unsupported and insecure contexts, rejected playback or analysis, and unknown errors in Japanese and English.
- Verify the preview, explicit copy, stale write isolation and manual fallback with synthetic names, IDs and keys. No identifiers or raw values may appear in the copied text.
- Page exit releases camera / microphone and sensor listeners, including streams delivered after exit.
- Automated synthetic lifecycle regressions cover overlaps, interruption at every asynchronous stage, stale callbacks, default fallback, cleanup, and camera/microphone independence. These do not certify physical devices or OS indicators.
- The checked-in `device-check.html` download matches the readable build except its build timestamp; the self-extract payload restores exact readable bytes.
- Speaker tone is generated locally with Web Audio.
- Display patterns are generated locally with CSS/DOM animation; no remote assets are required.
- Keyboard events are not globally intercepted outside the keyboard test area. Tab / Shift+Tab can leave it in both directions; blur releases held state without discarding history.
- Synthetic keyboard regressions cover scoped reset, summary, focus, repeated clears, fresh re-entry, navigation, ordinary keys, Escape, repeats, outside input, and Japanese / English copy.
- Gamepad haptics and motion tests fail gracefully when unsupported.
- `assets/favicon.svg` matches the embedded favicon / header visual concept.
- Japanese and English copy fits the mobile layout without horizontal overflow.
- Help keeps the background page still while its content scrolls. Closing Help restores normal page scrolling; the close control and final notes remain reachable at narrow, short viewport sizes in both languages.
- The canonical checker runs Help modal CSS/copy contracts on the source, readable release, root download, and decoded self-extract release. Native scrolling, geometry, and focus behavior still require browser verification.
- On smartphones, the fixed bottom navigation remains reachable with safe-area padding, only the selected test group is visible, tap targets remain comfortable, and the guided quick check can be dismissed without losing access to it.

## 11. Explicit decisions

- **Input files:** none.
- **File exports:** none. A user-initiated, plain-text clipboard snapshot is the only result export.
- **Third-party dependencies:** none.
- **Persistence:** language and quick-check visibility preferences only; diagnostic results remain session-only.
- **Undo/redo:** not needed; tests are transient.
- **Heavy async phases:** not applicable; permission-gated tests use untested → checking → checked / needs-attention / unsupported.
- **Bilingual UI:** required.
- **Network test:** intentionally excluded because it conflicts with the no-runtime-network privacy boundary.

## Brand icon consistency

- Brand backgrounds use #16624f with corner radii equal to exactly 25% of each background axis. Preserve foreground artwork, placement, and existing canvas padding across SVG assets, app headers, and embedded favicons.

## Build information placement

The final item in How to use & notes is a native アプリ情報 / About this app disclosure on every device, independent of the active tab. It shows the configured version, MIT License, and the build manifest time in YYYY-MM-DD HH:mm UTC. Include the full repository LICENSE in a nested disclosure available offline. Native keyboard activation must not dismiss Help. On desktop the footer repeats v<version> and MIT License, with a user-activated GitHub link to this repository. This link does not load resources at runtime.

## Header visibility

No version in the header and no duplicate hero heading. Verify the full app name, language and Help controls in Japanese and English at 320px, 360px, 390px and desktop widths. At 320×568 the guide Start button must clear the bottom navigation; at 393×252 the camera controls remain reachable while the guide is active.

## Release automation

- After a merge pushes the new version to `main`, the Release workflow reads the stable Semantic Versioning value from `app.config.json`.
- A previously released version is skipped; an existing tag without its Release is not moved or reused automatically.
- A new version runs repository validation, builds both standalone HTML variants, then creates `v<version>` on the validated commit and publishes the two HTMLs as GitHub Release assets.
- Publishing requires GitHub Actions `contents: write`; the separate Browser Kitty site repository is not updated by this workflow.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.

## v1.1.1 — Interaction requirements

The microphone meter now exposes its name and current input level to assistive technology.
