# Security Policy

## Supported version

Security fixes target the latest version on the default branch.

## Reporting a vulnerability

Do not publish sensitive vulnerability details in a public issue. Use the repository owner's private security reporting channel when available.

Include:

- Affected commit or version.
- Reproduction steps.
- Expected and actual behavior.
- Security impact.
- A minimal test file when file parsing is involved.

## Trust model

Device Check is a self-contained browser app. It has no backend, analytics, external runtime dependencies or automatic uploads. Its CSP sets `connect-src 'none'`.

- Camera and microphone tests request access separately, only after a user action. The app does not record audio or video. Stopping an input invalidates incomplete requests and releases late streams even if a browser permission prompt remains.
- The top indicator covers only this page’s camera and microphone operations. It cannot detect or stop another tab or application.
- The app does not accept files. It stores language and guide visibility preferences, not diagnostic results.
- The result preview uses a fixed list of eight tests and status labels. No device names or IDs, input values, media, raw errors, browser details or hardware measurements are included.
- Only an explicit Copy action writes the preview to the clipboard. The app never reads the clipboard. System clipboard history or synchronization can retain copied text outside the app. If writing is blocked, the user can copy the selected preview manually.

A generated HTML file is executable code. Distribute it through a trusted channel and verify hashes for high-trust workflows.

## Dependency review

Before adding or upgrading a package:

- Confirm the package identity and exact version.
- Review its license and required notices.
- Inspect the browser bundle and package scripts.
- Confirm every runtime support asset is embedded.
- Rebuild with a clean cache.
- Test with the network disabled.
