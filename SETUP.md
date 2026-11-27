# Set up TigerRelay

Try the [public demo](https://tigerrelay.web.app/) without an account or installation. To run the portable workspace or SQLite collector on your own machine, use a repository checkout, Node.js and a browser.

## 1. Clone and install

Use a GitHub account with read access to the private repository. Git Credential Manager, an authenticated GitHub CLI or an SSH key registered with GitHub can provide that access. The following commands work in PowerShell and POSIX shells with Git installed.

```sh
git clone https://github.com/PrathmeshAdsod/TigerRelay.git
cd TigerRelay
node --version
npm --version
npm ci
```

The release was tested with **Node.js 24.13.0** and **npm 11.6.2**. The repository pins Node in `.nvmrc` and npm in `package.json`. The installed service uses Node’s built-in SQLite and TypeScript support. Install the pinned toolchain before running the commands if your versions differ. The first install downloads the locked dependencies. Leave the provided `.env.example` untouched for the manual demo.

## 2. Start the portable workspace

```sh
npm run build
npm start
```

Open [Security watch](http://127.0.0.1:4173/) and choose **Check PDF reader** to compare this release’s inventory with Mozilla’s advisory. In desktop Chrome, **Check my project’s lockfile** reads a selected local npm lockfile, up to 8 MB. The browser retains a read-only handle. Verifying the case reads that same file again. If the permission expires or the file disappears, the result remains unresolved. For the hosted-build investigation, choose **Identify deployed reader** before verifying. The Vite production build emits the reader manifest and hashes from the final assets. Run the production preview above to exercise that evidence locally.

The previous [change rooms](http://127.0.0.1:4173/#/changes) for the coordinator workflow. Choose **Start a change** to enter a notice and track documents. **Find affected files in a working folder** requests read access to one ordinary directory. Select the materials whose text you want to retain. The browser checks linked materials roughly every eight seconds while the room is open and before closing the change. Restore access with **Reconnect working folder** if Chrome expires the permission. The portable version saves the room in IndexedDB. The installed version saves room data in SQLite. A directly chosen working folder is read through the browser in either profile. To share a correction, exchange the exported JSON request and return through your usual channel. The recipient can use the public owner return page without credentials.

Open [the handoff desk](http://127.0.0.1:4173/#/proofs) and choose **Try a practice handoff** or **Choose my folder**. An ordinary work folder needs two direct subfolders named `approved` and `outgoing`. The browser reads them on a four-second polling schedule subject to browser throttling. Permission loss or a missing folder holds packaging. For a separate investigation choose **Start with my evidence** from the previous document workspace in Settings. Enter a question, paste a message or read a file, and add another source to compare. Screenshot OCR and PDF reading download their bundled readers from this origin when first used. **Open example** starts a labelled rehearsal. **Compare AWS files** opens the separate structured audit tool. [Walkthrough](README.md#coordinate-a-change)

Keep using the same browser profile and origin to retain the workspace. The browser stores cases and the sample register in IndexedDB. For an offline rehearsal, wait for **Settings → Offline shell ready**, disconnect the browser, reload the same URL and add a private annotation. Restore the connection and confirm the annotation remains. This tests the offline app and its storage. Offline model execution has a separate device test.

For UI development, use `npm run dev` and the URL printed by Vite. Use the built preview above to test service-worker caching. Stop the foreground server with **Ctrl+C**.

## 3. Run the installed collector

The service reads the local project’s npm lockfile and the fixed public Mozilla advisory at startup and every 15 minutes. Set `TIGERRELAY_LOCKFILE` to the absolute path of an authorized version 2 or 3 npm lockfile before starting for a different project. Use a separate `TIGERRELAY_DATA_DIR` for each project. The same service checks TigerRelay’s published regional-response cache policy. Collection requires the service and machine to stay running. AI analysis runs in the active supported console. Neither check requires AWS credentials. The only inventory field requested from GitHub is the fixed public advisory ID. Private notes, versions and paths are never included in that request.

After building, start the installed profile in its own terminal from the repository root.

```sh
npm run start:installed
```

Open [the installed handoff desk](http://127.0.0.1:4317/#/proofs). It shows the full path of its `proof-desk` folder under the local data directory. Copy the signed-off versions into `approved` and the files for delivery into `outgoing`. Leave the collector running and close Chrome. It compares the folders every four seconds, saves observed changes in SQLite and shows the history when you reopen the desk. Sleeping, powering off or stopping the service pauses checks. On restart it observes the files then present. For the separate sample journal, open [the installed workspace](http://127.0.0.1:4317/). Under **Connections → Local sample journal**, check the reader status and last-read time. Run the sample emitter in a second terminal to append a benign event.

```sh
npm run sample:emit
```

The 1.5-second collector picks it up and adds a case to **Watch**. The emitter can run with the browser closed or while the service is stopped. On restart, the collector resumes from a persisted cursor. The installed service binds to loopback and serves its own application. Its API checks the origin and a per-process session token. Its SQLite history is independent of the portable browser’s history.

| System | Default installed data location |
| --- | --- |
| Windows | `%LOCALAPPDATA%\TigerRelay` |
| macOS | `~/Library/Application Support/TigerRelay` |
| Linux | `$XDG_DATA_HOME/tigerrelay`, falling back to `~/.local/share/tigerrelay` |

To isolate a rehearsal, set `TIGERRELAY_DATA_DIR` to the **same private directory** before running each terminal’s command. Choose a directory outside cloud-sync folders. On Windows, the following PowerShell command selects a rehearsal directory under your local application data. Run it in both terminal windows.

```powershell
$env:TIGERRELAY_DATA_DIR = Join-Path $env:LOCALAPPDATA 'TigerRelay-Rehearsal'
```

On macOS or Linux, set `export TIGERRELAY_DATA_DIR="$HOME/.tigerrelay-rehearsal"` in both shells. The optional `TIGERRELAY_PORT` changes the installed server port. The default paths and port work without any configuration.

## 4. Run the release checks

Install Google Chrome on the test machine. Run the complete release gate from a fresh credential-free checkout.

```sh
npm run verify:release
```

This command stops on the first failed stage. The browser suites start their own loopback servers, use isolated browser contexts, and create temporary storage. No existing running preview is required. For Playwright-managed Chromium, first run `npx playwright install chromium`. Set `$env:TIGERRELAY_BROWSER_CHANNEL = 'chromium'` in PowerShell, or `export TIGERRELAY_BROWSER_CHANNEL=chromium` in a POSIX shell, then run the same gate. The Chromium fixture run does not require a downloaded Gemini model.

| Command | Check |
| --- | --- |
| `npm test` | Domain rules, replay, private routing, SDK serialization and SQLite persistence |
| `npm run benchmark` | Rule outcomes for the 48-case catalog and 12 additional controls |
| `npm run typecheck` | Strict TypeScript checks |
| `npm run build` | Type check, optimized bundle and versioned offline shell |
| `npm run test:browser` | Portable and installed production UI, independent handoff sessions, offline editing, responsive behavior and automated accessibility |
| `npm run test:provider` | Separately built production app with test-only configuration, real Firebase SDK and intercepted responses |

To intentionally refresh the checked-in screenshots, set `TIGERRELAY_CAPTURE=1` for `npm run test:browser` after building. Leave it unset for routine verification. The private repository also includes an on-demand **Actions → Release check** workflow. It uses Ubuntu and Playwright Chromium. The [release runbook](docs/production-testing.md) describes what each pass establishes.

## Manage evidence and rehearsal data

**Evidence → Import observation** accepts one UTF-8 JSON observation up to 64,000 bytes. Use an authorized export in the format shown in [sample-import.json](public/sample-import.json). Include `version` (1), `kind` (`authorized-observation`), `recordId`, `title`, `source`, `observedAt` (ISO date-time with zone) and `description`. IDs accept up to 72 ASCII letters, digits, underscores or hyphens. Unexpected fields and conflicting duplicate records are rejected. Importing a file creates private local evidence.

Review files are explicit exports containing selected synthetic practice records. Downloaded files remain wherever the reviewer saved them. **Settings** lets an operator delete a selected case or confirm a full rehearsal reset. A reset removes local case history, restores the production deployment case and clears the synthetic register. In the installed profile a full reset also clears the sample source journal. Deleting just an installed case preserves its source event. Use a disposable browser profile or a separate installed directory for a clean rehearsal that preserves your existing cases.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| Private clone reports “Repository not found” | Check access for the exact GitHub identity used by your Git client. |
| SQLite or TypeScript fails at startup | Compare `node --version` with `.nvmrc`, select the pinned runtime and rerun `npm ci`. Node may print an experimental SQLite notice during a successful run. |
| The default port is occupied | Use Vite’s printed preview URL or set a free installed port. Changing the portable port opens a different browser storage origin. |
| Installed session rejected or reader stale | Restart the collector if needed and reopen the printed 127.0.0.1 URL to receive its current token. Confirm the emitter and reader use the same writable directory. |
| Offline reload fails | Open the built portable app online using the same origin and browser profile. Allow site storage and wait for **Offline shell ready**. |
| Chrome executable unavailable | Install desktop Chrome or use the Playwright Chromium steps above. |
| Evidence changed during review | Reopen the case, inspect the new revision and preview the eligible fields again. Previous decisions remain in **Activity**. |
| Firebase is unconfigured or access is denied | Continue manually. For the later integration phase, use the [owner setup and device protocol](docs/verification.md) and record the result in the [release runbook](docs/production-testing.md). |

The local connector reads the bundled synthetic SQLite source. The public site serves the portable workspace. The installed collector remains on loopback.

## Production hosting

The public origin is [tigerrelay.web.app](https://tigerrelay.web.app/). The existing Firebase project ID is `tigerrelay`. Its Spark plan has billing disabled. The web app uses normal domain-restricted reCAPTCHA Enterprise attestation with App Check enforced for Firebase AI Logic. Optional AI monitoring is off.

Firebase Hosting serves a small country-specific availability response for cloud review. The client fetches it without cookies or caching immediately before cloud access. The build defaults unknown locations to ineligible, and the service worker excludes this response. Refresh the territory list when Google changes unpaid access. [Provider regions](https://ai.google.dev/gemini-api/docs/available-regions) · [Gemini terms](https://ai.google.dev/gemini-api/terms)

For an authorized deployment from this repository, use the public web app settings and site key in the ignored `.env.production.local`. Run the credential-free release gate in a separate clean checkout. Then build the configured checkout and deploy just its static assets.

```sh
npm run build
firebase deploy --only hosting --project tigerrelay
npm run test:production
```

To repeat the exact-request comparison with one real cloud generation using only the allowlisted synthetic flyer excerpt, run `npm run test:production -- --cloud`. The default hosted smoke test uses no model calls. The repo contains the static hosting rules in [firebase.json](firebase.json). Rebuild after any change to Vite settings. Keep Firebase CLI login credentials and App Check debug tokens out of Vite settings.
