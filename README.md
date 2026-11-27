# TigerRelay

A venue move creates three different jobs. Someone must correct the attendee invitation, check the volunteer run sheet and preserve the supplier’s delivery entrance. TigerRelay gives the coordinator a local change room to find the affected documents, request corrections and see exactly which versions have been reviewed.

**[Open change rooms](https://tigerrelay.web.app/#/changes)** in desktop Chrome. Choose **Try the venue change** for a signed-out practice room, or **Start a change** to use your own notice and documents.

![A change room with the current venue decision and materials grouped by owner](docs/screenshots/change-room.png)

## Coordinate a change

For a documented event, choose **Open historical replay**. The May 7, 2025 campus schedule placed the Grinnell College ceremony on Central Campus and the picnic at Cleveland Beach. The May 18 revision gave the ceremony, picnic and graduate assembly different indoor destinations. The room links to both publications and the college’s later report. Its source summaries are retrospective. Your review decisions belong to this local replay. [Original schedule](https://myemail.constantcontact.com/Campus-Memo-for-May-7--2025.html?aid=QkpsZPxHsbU&soid=1101855135914) · [Relocation notice](https://www.grinnell.edu/news/commencement-ceremony-monday-may-19-moved-indoors)

1. Give the room a decision source, its original instructions and the two phrases that changed. Keep any exceptions in the notice.
2. Under **Track materials**, paste a document, read local files, or choose **Find affected files in a working folder**. The folder reader checks supported top-level documents for the old and new wording, plus shared terms that point to a specific passage in the notice. Review the suggested files and add any that use different words. Each room tracks up to 12 materials.
3. Select **Triage on device** in a supported Chrome profile. The Firebase model reads the notice and each open material, cites its sources and proposes an interpretation. You can enable ongoing device readings for new versions while the room is open. In the practice room, select the supplier material to compare the device result with an optional, consented cloud reading of the supplier sheet alone.
4. Choose **Request correction** and edit the instructions for the responsible person. For a pasted or imported material, share the downloaded request through your normal channel. Its recipient opens the [owner return page](https://tigerrelay.web.app/#/changes/respond), supplies revised text or a file and sends back the downloaded response. Use **Receive correction** to inspect it. For a linked material, its owner saves the correction in the actual folder.
5. Use **Review wording** to confirm a current version or record an exception with an exact quote from the notice. When every material has a decision, close the room and download the record. A changed linked file reopens its review. A revised notice reopens the entire room.

Each room belongs to its coordinator’s browser profile or installed workspace. People exchange request and return files themselves. Owner labels identify responsibility, and anyone holding a request can prepare a response. Confirm the sender through your usual channel. Ordinary working folders need no setup or matching originals. Folder discovery reads up to 40 supported files at the top level. Text extraction, English OCR and PDF page limits are described below.

## Check an exact-file handoff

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

Open [change rooms on port 4173](http://127.0.0.1:4173/#/changes) and choose **Try the venue change**. The optional practice library lives in **Connections**. [Full setup and troubleshooting](SETUP.md)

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
