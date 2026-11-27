# TigerRelay

TigerRelay watches the files a team is about to deliver. A client approved a ₹999 workshop flyer. The outgoing folder contains a later ₹1,499 export with the same filename. The desk catches that switch, explains the changed wording on a supported device, and holds the delivery ZIP until every outgoing file matches its reference copy.

**[Open the handoff desk](https://tigerrelay.web.app/#/proofs)** in desktop Chrome. Choose **Try a practice handoff** for a signed-out walkthrough with real local files containing synthetic copy, or **Choose my folder** for your own work. **Download starter folder** gives you an ordinary ZIP to extract and edit in your own tools.

![The handoff desk holding a delivery because the outgoing flyer changed](docs/screenshots/handoff-desk.png)

## Try a handoff

1. Start the practice handoff. The venue note matches and the flyer differs. One exception holds the entire delivery.
2. On supported Chrome, select **Enable on-device briefs** once. The local model explains changed documents as they arrive. **Inspect changed copies** opens the source-linked case. On the curated example, **Inspect AI evidence** also offers a cloud reading of the exact outgoing synthetic excerpt after consent. Personal folders use the device route.
3. Select **Save corrected flyer**. The practice editor writes a new file. Wait for the watcher to report **Ready to package**. Download the checked ZIP and open `receipt.json` to see the filenames and SHA-256 values alongside the actual outgoing files.
4. For your own job, put signed-off files in `approved/` and candidate deliveries in `outgoing/` under one folder. Names must match exactly. Browser watches resume with folder permission while the app is open. The installed service watches its designated folder with Chrome closed while the service and computer are running. Both modes read working files without modifying them.

The desk checks up to 24 ordinary files per folder, 8 MB per file and 48 MB total. It compares the entire file regardless of format. Semantic readings are available for supported text, PDF and screenshot excerpts. Different encodings or PDF metadata can hold a delivery even if the pages look alike. A person decides which file belongs in the reference folder. The receipt records the checked bytes, without authenticating the approver or proving delivery to a recipient.

## Run the demo

Use **Node.js 24.13.0**, **npm 11.6.2** and desktop Chrome. Install the dependencies and start the production preview from the repository root.

```sh
npm ci
npm run build
npm start
```

Open [TigerRelay on port 4173](http://127.0.0.1:4173/) and choose **Open handoff desk**. The optional practice library lives in **Connections**. [Full setup and troubleshooting](SETUP.md)

## Additional investigations

1. Open **Creative work → Open example**. The client approved ₹999 and the flyer advertises ₹1,499. Click through to the originals.
2. Open **Inspect AI evidence**. A prepared Chrome device can consider both sources. For the optional cloud reading, inspect and approve the exact outgoing synthetic flyer. Compare the citations and what each route can establish.
3. Select **Record next step → Draft a question from these sources**. Edit and save your request, then **Reveal follow-up source**. The new proof lists ₹999. The previous proof and your earlier decision remain in history.
4. Return home and choose **Start with my evidence**. Enter a question of your own and one or more sources. The text reader accepts TXT, Markdown and CSV. The PDF reader extracts embedded text from the first six pages. English OCR accepts PNG, JPEG and WebP. Review the extracted text before saving. Each file can be up to 8 MB. The app saves a maximum of 5,500 characters per source. Compare arbitrary wording using **Compare specific wording** and keep exact passages linked to both originals. You can add more evidence later.
5. Try **Family plans** and **Customer support** for different questions. The [specialist AWS investigation](https://tigerrelay.web.app/#/investigate/AR-1842) also checks structured CloudTrail scope and approval time. The [deployment case](https://tigerrelay.web.app/#/investigate/DEP-001) independently reads a live Firebase response. [Judge instructions](docs/submission.md)

## Where the data goes

| Path | Data and authority |
| --- | --- |
| Portable workspace | Cases, decisions and the synthetic review register persist in IndexedDB for that browser profile and origin. After the first production load, **Settings → Offline shell ready** indicates that the app can reopen offline. |
| Installed collector | Run `npm run start:installed` after building. Open [the installed workspace](http://127.0.0.1:4317/). A loopback service reads a fixed local sample journal into SQLite. Run `npm run sample:emit` from a second terminal to append an event with the browser closed. |
| Imported evidence | **Start with my evidence** reads private material locally. **Compare AWS files** accepts an AWS log and optional ticket. **Evidence → Import observation** also accepts a bounded observation export. Operator text, imported evidence and accepted reviewer responses stay local. [Example observation](public/sample-import.json) |
| Firebase AI Logic | The device route requires a synthetic probe to return on-device provenance before receiving private context. Cloud review accepts only allowlisted synthetic catalog fields after explicit consent. Real messages, documents, screenshots, AWS imports, tickets, annotations and live Hosting readings stay local. The document and OCR readers download their software from the app’s own origin on first use. The case retains the reported source and validated evidence references. The manual workflow makes no provider requests. |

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
