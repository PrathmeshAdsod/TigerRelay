# TigerRelay

An access review changes. One operator remembers scheduling maintenance. Another says the change was unexpected. TigerRelay gives small engineering teams a place to inspect the original observation, compare private context, record a decision and check a specific outcome.

**Start with Explore demo.** The local release works without an account. The optional Firebase adapter needs an owner-configured project and a supported Chrome device. See the [verified release status](STATUS.md) for the distinction between working local features and live competition qualification.

![Administrative change, its private note, linked finding and review controls](docs/screenshots/investigation.png)

## Run the portable workspace

Install **Node.js 24.13.0** and **npm 11.6.2**. From this checkout, run the following commands. The initial dependency installation requires internet access.

```sh
npm ci
npm run build
npm start
```

Open [the portable workspace](http://127.0.0.1:4173/). A secure local origin is required for IndexedDB and the service worker. For development use `npm run dev` and its printed URL. The production build prepares offline caching. Stop either server with Ctrl+C.

## Judge walkthrough

1. Select **Explore demo** to open **TR-001, Administrative change**. The demo opens with six cases. Connections lets you load any of the 48 curated cases. Move between the observed record and the private note using the timeline or arrow keys. Click a citation to return to its source. Undated context is identified in the sequence.
2. Expand **Compare the same observation with different private context**. TR-001 and TR-002 contain the same observable change and different private notes. Both lack a matching approval. The finding labelled **Rule check** comes from deterministic evidence checks.
3. Select **Inspect relay**. Read the included fields, the excluded material and the exact generation input. Cloud submission requires a configured project, an eligible sample and consent to this revision. Private imports and annotations have no cloud route. In the credential-free demo, close the drawer to continue manually.
4. Choose **Review case → Record review**, enter a rationale and save. Select **Read register now** before a register entry exists to see **Unknown**. Choose **Update sample register**, then **Read register now** again. **Verified** describes the matching case, evidence revision and decision in the synthetic register. It establishes nothing about a real system’s safety.
5. Append a private annotation. The new evidence revision reopens the case. **Activity** retains the older review and read. In **TR-043**, even a recorded decision leaves the fresh outcome unavailable.
6. For a file handoff, select **Review handoff**, choose eligible records, preview and export. In a second browser profile, open Review handoff and import the packet. Supply a reviewer label and response and export that file. In the originating case, preview and accept the response. The reviewer label is unverified and acceptance creates a private evidence record.

## Run the installed collector

After the same build, start a second terminal in the checkout.

```sh
npm run start:installed
```

Open [the installed workspace](http://127.0.0.1:4317/). **Connections → Local sample journal** reports the actual SQLite reader health and timestamps. **Produce sample event** appends a benign entry. The collector polls every 1.5 seconds and persists a cursor and case ingestion in one transaction. A separate source connection reads the journal and the outcome register. Close the browser and run the producer from another terminal:

```sh
npm run sample:emit
```

The producer can run while the collector is stopped. On restart the collector reads queued events once. Keep the Node process running for continued collection. This profile serves its own built UI, binds to 127.0.0.1, checks Host and Origin, and requires a per-process same-origin session token for its narrow API. The portable UI has no integration with this listener. Neither profile accepts a target URL, command or real infrastructure write. SQLite ships with the pinned Node release and may print its experimental API warning.

The installed databases default to `%LOCALAPPDATA%\TigerRelay` on Windows, `~/Library/Application Support/TigerRelay` on macOS and `$XDG_DATA_HOME/tigerrelay` or `~/.local/share/tigerrelay` on Linux. An operator can select a private local directory with `TIGERRELAY_DATA_DIR` before starting **both** producer and collector. `TIGERRELAY_PORT` changes the installed port. Keep the data directory outside cloud-sync folders. Portable IndexedDB and installed SQLite have independent histories.

## Import, retention and offline use

**Evidence → Import observation** accepts a single version 1 JSON file of up to 64,000 bytes. Download [the example](public/sample-import.json) or use the example link in the dialog. Required fields are `version`, `kind` (`authorized-observation`), `recordId`, `title`, `source`, `observedAt` (ISO date-time with a zone) and `description`. Record IDs accept up to 72 ASCII letters, digits, underscores or hyphens. Unknown fields and conflicting duplicates are rejected. Use exports you are authorized to read. Production Wazuh connectivity has not been tested.

- Original evidence is preserved. Corrections, reviewer responses, interpretations and scoped decisions retain history. Conflicting concurrent writes prompt a refresh.
- User-entered text and arbitrary imports stay local. Review-file export is limited to catalog fields explicitly selected by the operator. There is no remote case database or telemetry in the manual workflow.
- **Settings** shows the storage authority, lets you delete the selected case, or resets the workspace after confirmation. Reset removes local case history and the synthetic register and restores curated cases. Installed case deletion preserves the source journal's original event. Installed reset also clears that synthetic journal. Review files you downloaded remain in the location you chose.
- Browser data belongs to the origin and browser profile. Clearing site data or browser eviction may remove it. Drafts belong to the current tab. Device-level access and backups remain the operator's responsibility.
- For offline use, start the production portable build, visit **Settings** and wait for **Offline shell ready**. Disconnect, reload the same origin and open a saved case. Edits remain in IndexedDB. Installed-mode freshness requires a running local service. On-device inference additionally requires a prepared model in an active supported Chrome tab.

## Optional Firebase qualification

No Firebase settings are necessary for the walkthrough above. For genuine hybrid testing use an owned Spark project, the Gemini Developer API provider, a registered Firebase web app, App Check and an eligible unpaid text model. Verify eligibility for the actual region and account before enabling cloud access. Keep billing unlinked.

1. Copy `.env.example` to `.env.local`. Enter only the Firebase public web configuration and public reCAPTCHA Enterprise site key. Never put a service-account credential, debug token or raw Gemini API key in Vite environment variables.
2. Register the origin and app with App Check. For local development follow the official debug provider procedure. In the local page’s developer console, before opening **Inspect relay** or initializing Firebase, set `self.FIREBASE_APPCHECK_DEBUG_TOKEN = true`. Privately register the generated token in the owner’s console. A shared public debug token is unsuitable for judge access.
3. If the project enforces authenticated cloud requests, enable Anonymous sign-in and explicitly set `VITE_CLOUD_ANONYMOUS_AUTH=true`. The app requests that sign-in when the operator approves a cloud review. Restart the dev server or rebuild and restart production after configuration changes.
4. Open **Inspect relay → Prepare device model** on the qualified desktop Chrome device. Firebase initializes the model after the user gesture. A fixed synthetic readiness probe must return SDK-reported on-device provenance before private evidence can enter that model. Then select **Interpret locally**.
5. Select eligible sample fields, inspect the exact generation input, confirm and choose **Continue with cloud review**. The preview includes the generation configuration and prompt. The SDK supplies transport headers and App Check metadata separately. The release pins the application’s cloud model to `gemini-3.5-flash-lite` and limits attempts to 12 per tab session. Operators must confirm provider quotas independently. Find both validated analyses, their inputs, citations, open questions and provenance in the case file.

Read [account setup, device prerequisites and official verification sources](docs/verification.md) for the full live protocol. Live App Check, actual model results, latency, regional access and actual offline Nano behavior remain owner-assisted checks.

## Verify locally

```sh
npm run typecheck
npm test
npm run benchmark
npm run build
npm run test:browser
npm run test:provider
```

Browser tests require installed **Google Chrome**. They open isolated headless Chrome profiles and temporary loopback servers and databases. To use Playwright-managed Chromium, install its browser with `npx playwright install chromium` and set `TIGERRELAY_BROWSER_CHANNEL=chromium`. Set `TIGERRELAY_CAPTURE=1` to refresh the four screenshots under `docs/screenshots`. The provider suite runs a configured local app with an intercepted App Check exchange, a stubbed Chrome device API and intercepted cloud responses. It never calls a real model. The tests require no user browser profile, Firebase credentials or paid service. [Benchmark and limitations](docs/evaluation.md) · [Visual QA](docs/qa.md)

## Troubleshooting

| Symptom | Recovery |
| --- | --- |
| A port is occupied | Use the URL printed by Vite, or choose a free installed port via `TIGERRELAY_PORT`. A different portable origin has its own IndexedDB. |
| Installed workspace rejects the session | Reopen the exact printed 127.0.0.1 URL after restarting the service. Refresh obtains a new process token. |
| Collector unavailable or stale | Check that the process is running and the operator can read/write the local data directory. Retry Connections. A historical read cannot establish a new outcome. |
| Model unconfigured or unavailable | Continue the manual workflow. Check the web app settings, browser API availability, disk space and user-gesture preparation against the live protocol. |
| Quota, attestation or region error | Retain the case and continue locally. Verify account eligibility, origin, free quota and App Check for that project. Cloud retries are manual. |
| Evidence changed during review | Close and reopen the case or packet, inspect the new revision and confirm again. Older reviews remain in Activity. |
| Offline app will not reload | Prepare the built portable app online on the same origin and browser profile first. Check that the browser permits site storage and service workers. |

## Project map and license

`src/domain.ts` and `src/operations.ts` govern evidence and reviewed state. `src/relay.ts` constructs approved inputs, and `src/firebase-adapter.ts` integrates Firebase. `src/store.ts` selects the storage authority. `server/` contains the fixed-scope local journal, collector and same-origin web service. `src/data/` contains synthetic inputs. Expected labels live exclusively under `tests/data/`.

[Apache License 2.0](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [Judging criteria, submission draft and three-minute script](docs/submission.md)
