# Offline verification: Device Check

## Build

1. Build with `build-standalone.bat`. After an intentional source change, copy `dist/index.html` to `device-check.html`.
2. Run `./scripts/check-repository.ps1` and `node --test tests/mobile-build-info.test.cjs`. The release checks compare the root download to the readable build except for its timestamp, and compare the decoded self-extract payload byte for byte.
3. With the same Playwright and Chromium as the PR preview job, run `node scripts/mobile-help.browser.cjs`. This opens all three files directly in Japanese and English, including 320×568 and 393×252 viewports. It does not access a real camera or microphone.

## Browser checks

Open `dist/index.html`, `dist/index.self-extract.html` and `device-check.html` via `file://` with a fresh browser profile. Block external requests and reload. Check that the self-extracting loader disappears with the same favicon, correct text and no decompression or CSP errors. For a hosted build, allow only the initial HTML load. Do not follow the external GitHub link during this test.

- Verify one product heading, a working language switch and Help. Confirm the desktop local-processing badge and footer are absent on phones. The footer version and the version in Help must match `app.config.json`.
- Open Help from each mobile tab. Scroll to About this app, use Enter and Space to expand the two disclosures, and compare the UTC time with `StandaloneAssets.manifest.generatedAtUtc` and the license with `LICENSE`. Check independent scrolling, focus return, Close, Escape and backdrop dismissal.
- Start a pre-call guide. No permission is requested until the corresponding device test starts. At 320×568 the Start button clears the bottom navigation. At 393×252 scroll through the guide to reach the controls and back to change steps.
- Use only mocked permissions and generated signals for automated media checks. Deny each request, retry, cancel a pending request and resolve it late. Check that obsolete tracks are released and failed attempts do not count. With a generated stream, change languages and verify the selected input stays active and fallback labels update.
- Switch tabs, advance and finish the guide while synthetic inputs are active. The guide alone does not stop them. Stop each input, check that its tracks are released and the camera preview or microphone meter clears. Check page exit with pending and live inputs.
- Test keyboard navigation and reset with dummy keys. Exercise the pointer area, display patterns and manual confirmation. Simulate gamepad and motion events rather than relying on connected hardware. Reload: results clear, while only language and guide visibility can persist.
- Confirm zero automatic HTTP requests after load and no console errors. Some browsers restrict device APIs on local files; use HTTPS when needed. Synthetic checks do not certify physical hardware, permissions, audio output or native mobile browsers.

This tool has no file input, file export, saved diagnostic history or runtime library download.
