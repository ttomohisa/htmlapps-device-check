# Offline verification: Device Check

## Build

1. Build with `build-standalone.bat`. After an intentional source change, copy `dist/index.html` to `device-check.html`.
2. Run `./scripts/check-repository.ps1` and `node --test tests/mobile-build-info.test.cjs`. The release checks compare the root download to the readable build except for its timestamp, and compare the decoded self-extract payload byte for byte.
3. With the same Playwright and Chromium as the PR preview job, run `node scripts/mobile-help.browser.cjs`. This opens all three files directly in Japanese and English, including 320×568 and 393×252 viewports. Its additional 320px and desktop cases exercise joint Stop, late permission, guide completion, report privacy and manual fallback using simulated inputs and clipboard writes. It does not access a real camera, microphone or clipboard.

## Browser checks

Open `dist/index.html`, `dist/index.self-extract.html` and `device-check.html` via `file://` with a fresh browser profile. Block external requests and reload. Check that the self-extracting loader disappears with the same favicon, correct text and no decompression or CSP errors. For a hosted build, allow only the initial HTML load. Do not follow the external GitHub link during this test.

- Verify one product heading, a working language switch and Help. Confirm the desktop local-processing badge and footer are absent on phones. The footer version and the version in Help must match `app.config.json`.
- Open Help from each mobile tab. Scroll to About this app, use Enter and Space to expand the two disclosures, and compare the UTC time with `StandaloneAssets.manifest.generatedAtUtc` and the license with `LICENSE`. Check independent scrolling, focus return, Close, Escape and backdrop dismissal.
- Start a pre-call guide. No permission is requested until the corresponding device test starts. At 320×568 the Start button clears the bottom navigation. At 393×252 scroll through the guide to reach the controls and back to change steps.
- Use only mocked permissions and generated signals for automated media checks. Deny each request, retry, cancel a pending request and resolve it late. Check that obsolete tracks are released and failed attempts do not count. With a generated stream, change languages and verify the selected input stays active and fallback labels update.
- Start both inputs; confirm the activity bar says starting before acquisition and on before preview, audio setup or enumeration completes. Switch tabs, advance, hide and finish the guide. Check that no operation restarts or stops on its own. At 320×568 and 393×252 check that the pinned header, guide and bottom navigation do not hide controls.
- Mix a live camera with a pending mic, then reverse the roles. Stop both, deliver delayed results, and verify that every track ends, camera source and mic meter clear, and no loop or audio context is left. Stop either input individually and verify that the other stays on. Check page exit, an ended track, a replacement and completed versus interrupted guide counts.
- Simulate permission or policy denial, a missing device, an unreadable input, an unknown exception, insecure origin, missing APIs and failed playback / audio setup. Change languages and verify recovery advice without raw error text. Do not mistake an unreadable input for proof another app is using it.
- Put synthetic names, identifiers and keystrokes in the UI. Preview results from the device summary and verify eight fixed statuses and the checked count only. Trigger a status change behind the preview. Stub clipboard writes: only Copy writes, and it must write exactly the preview. Deny or omit clipboard support and check selection and manual copy. Close and reopen during a write to check stale responses. Test keyboard-only use, Escape, Close, backdrop, focus return and no clipboard reads.
- Test keyboard navigation and reset with dummy keys. Exercise the pointer area, display patterns and manual confirmation. Simulate gamepad and motion events rather than relying on connected hardware. Reload: results clear, while only language and guide visibility can persist.
- Confirm zero automatic HTTP requests after load and no console errors. Some browsers restrict device APIs on local files; use HTTPS when needed. Synthetic checks do not certify physical hardware, permissions, audio output or native mobile browsers.

This tool has no file input, file export, saved diagnostic history or runtime library download.
