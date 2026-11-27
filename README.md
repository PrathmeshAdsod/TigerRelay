# TigerRelay

TigerRelay helps an on-call engineer decide whether an administrative change has enough evidence to close. Open the original observation, compare it with a private operator note, follow a finding back to its source, and record a decision. A separate register read shows whether the recorded outcome matches that decision.

**[Open the live demo](https://tigerrelay.web.app/)** in desktop Chrome and choose **Explore demo**. No sign-in is required. The public workspace stores each visitor’s cases in their browser. The optional installed profile adds a persistent SQLite collector. [Verified release status](STATUS.md)

![TigerRelay workspace overview showing case files, local evidence, a featured investigation and the review queue](docs/screenshots/landing.png)

The overview shows counts from your workspace. Select a column in **Evidence by case** to open the underlying investigation, or choose **Open Watch** to filter the full queue. [Case view](docs/screenshots/investigation.png) | [Mobile overview](docs/screenshots/overview-mobile.png)

## Run the demo

Use **Node.js 24.13.0**, **npm 11.6.2** and desktop Chrome. Install the dependencies and start the production preview from the repository root.

```sh
npm ci
npm run build
npm start
```

Open [TigerRelay on port 4173](http://127.0.0.1:4173/) and select **Explore demo**. Six cases are ready to inspect. **Connections** lets you open any of the 48 curated cases. Leave the Firebase settings empty for this walkthrough. [Full setup, local data locations and troubleshooting](SETUP.md)

## A case to try

| Step | What to do | What to look for |
| --- | --- | --- |
| 1. Inspect | In **TR-001 · Administrative change**, select the observation and the private note on the timeline. Follow a finding citation. | The operator recalls scheduling maintenance. The case still lacks a matching approval record. |
| 2. Compare | Expand **Compare the same observation with different private context**. Inspect **TR-002**. | The observed change is the same. The second operator says they did not request it. |
| 3. Check the boundary | Open **Inspect relay**, select eligible sample evidence and expand the request preview. | You can inspect the exact cloud generation input. The private note stays on the device. |
| 4. Decide and verify | In TR-001, select **Review case → Record review**, add a rationale and save. Use **Read register now**, then **Update sample register** and read again. | The first read returns **Unknown**. **Verified** requires a matching record for the case, revision and decision. Adding a private annotation reopens review and preserves the history. |
| 5. Try a missing source | Open **TR-043** from Connections. Record a decision and read the register. | The case shows **Unavailable**. The next operator can see what still needs checking. |

For a second reviewer, use **Review handoff** to preview and export selected sample records. Open the packet in a separate browser profile and return a response file. The originating operator previews and accepts it as private evidence. Reviewer labels are self-reported. [Judging criteria and three-minute demo script](docs/submission.md)

## Where the data goes

| Path | Data and authority |
| --- | --- |
| Portable workspace | Cases, decisions and the synthetic review register persist in IndexedDB for that browser profile and origin. After the first production load, **Settings → Offline shell ready** indicates that the app can reopen offline. |
| Installed collector | Run `npm run start:installed` after building. Open [the installed workspace](http://127.0.0.1:4317/). A loopback service reads a fixed local sample journal into SQLite. Run `npm run sample:emit` from a second terminal to append an event with the browser closed. |
| Imported evidence | **Evidence → Import observation** accepts a bounded, authorized JSON export. Operator text, imported evidence and accepted reviewer responses stay local. [Example observation](public/sample-import.json) |
| Firebase AI Logic | The device route requires a synthetic probe to return on-device provenance before receiving private context. Cloud review accepts selected fields from the curated catalog after explicit consent. The case retains the reported source and validated evidence references. The manual workflow makes no provider requests. |

## Verify a release

```sh
npm run verify:release
```

Run this gate from a clean, credential-free checkout. All **48** fixtures matched their expected approval and register states. The provider regression uses the real SDK with intercepted responses. On the public site, Chrome also completed genuine on-device inference and an attested Gemini 3.5 Flash-Lite request. [Evaluation](docs/evaluation.md) · [Browser QA](docs/qa.md) · [Production checks](docs/production-testing.md)

Production uses Firebase Hosting on Spark with billing disabled. Cloud review requires consent and enforced App Check. On-device availability varies by Chrome profile and hardware. The manual investigation works independently of both models. [Deployment setup](SETUP.md#production-hosting) · [Firebase verification](docs/verification.md)

## Repository guide

| Resource | Use it for |
| --- | --- |
| [SETUP.md](SETUP.md) | Private clone, pinned tools, both profiles, retention, offline use and troubleshooting |
| [Production testing](docs/production-testing.md) | Reproduce a clean release, record live results and decide which demo claims are supported |
| [STATUS.md](STATUS.md) | Measured behavior and outstanding release gates |
| [Submission plan](docs/submission.md) | Judging rubric, recording outline and publication checklist |
| [src/](src/) · [server/](server/) · [tests/](tests/) | React workspace and evidence rules, local collector, regression suites and fixture labels |

TigerRelay is licensed under the [Apache License 2.0](LICENSE). Bundled fonts, icons and dependencies have [third-party notices](THIRD_PARTY_NOTICES.md).
