# TigerRelay

TigerRelay helps an on-call engineer close a production change with evidence. The first case follows a real Firebase Hosting configuration from its Git record to the response served to a visitor. An engineer can retain private context on-device, request a second reading of selected release facts, and save a decision with a fresh source check.

**[Open the live demo](https://tigerrelay.web.app/)** in desktop Chrome and choose **Inspect live case**. No sign-in is required. The public workspace stores each visitor’s cases in their browser. The optional installed profile adds a persistent SQLite collector. [Verified release status](STATUS.md)

![TigerRelay workspace overview showing case files, local evidence, a featured investigation and the review queue](docs/screenshots/landing.png)

The overview shows counts from your workspace. Select a column in **Evidence by case** to open the underlying investigation, or choose **Open Watch** to filter the full queue. [Deployment case](docs/screenshots/release-case.png) | [Mobile overview](docs/screenshots/overview-mobile.png)

## Run the demo

Use **Node.js 24.13.0**, **npm 11.6.2** and desktop Chrome. Install the dependencies and start the production preview from the repository root.

```sh
npm ci
npm run build
npm start
```

Open [TigerRelay on port 4173](http://127.0.0.1:4173/) and choose **Inspect live case**. The live response requires internet access. The practice library is available in **Connections**. [Full setup and troubleshooting](SETUP.md)

## A case to try

| Step | What to do | What to look for |
| --- | --- | --- |
| 1. Inspect | Open **DEP-001 · Regional AI cache policy**. Read the versioned configuration and the timestamped response captured on 27 November. | Git commit `3d8416b` specifies that the regional response must be private and must not be stored. |
| 2. Observe | Choose **Capture live response**. | A fresh HTTPS HEAD request reads the public endpoint. The record shows the time, HTTP status and cache policy seen from your location. |
| 3. Interpret | Add your own private observation. Open **Inspect relay**. On supported desktop Chrome, prepare the device model and interpret locally. Preview and approve the exact cloud request if eligible. | The device sees local evidence. The cloud receives only the selected versioned configuration. Each result links to its evidence IDs. |
| 4. Verify | Select **Review case → Record review**, enter your rationale, save, then choose **Check live policy**. | A second network read checks the current response. **Verified** describes the observed cache policy at that time. A mismatch or unavailable source stays visible in the review history. |

Judges can start from [the live case](https://tigerrelay.web.app/#/investigate/DEP-001) in a fresh Chrome profile, free of charge. No account, test password, Firebase console access or installation is required for the hosted workflow. [Testing instructions and recording outline](docs/submission.md)

## Where the data goes

| Path | Data and authority |
| --- | --- |
| Portable workspace | Cases, decisions and the synthetic review register persist in IndexedDB for that browser profile and origin. After the first production load, **Settings → Offline shell ready** indicates that the app can reopen offline. |
| Installed collector | Run `npm run start:installed` after building. Open [the installed workspace](http://127.0.0.1:4317/). A loopback service reads a fixed local sample journal into SQLite. Run `npm run sample:emit` from a second terminal to append an event with the browser closed. |
| Imported evidence | **Evidence → Import observation** accepts a bounded, authorized JSON export. Operator text, imported evidence and accepted reviewer responses stay local. [Example observation](public/sample-import.json) |
| Firebase AI Logic | The device route requires a synthetic probe to return on-device provenance before receiving private context. Cloud review accepts only the versioned release fields or selected practice catalog fields after explicit consent. The case retains the reported source and validated evidence references. The manual workflow makes no provider requests. |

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
