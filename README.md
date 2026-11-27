# TigerRelay

TigerRelay helps people settle a question when the records tell different stories. Bring the client’s message and the flyer proof, a refund promise and a receipt, or two conflicting pickup instructions. Ask your own question, compare the original passages and record what you need to confirm. Adding a new subject takes no code or template.

**[Open the workspace](https://tigerrelay.web.app/)** and choose **Start with my evidence**. Paste text, paste a screenshot, or read an ordinary file on your device. Judges can try the [campaign example](https://tigerrelay.web.app/#/investigate/ST-OFFER) without a login. The examples are synthetic and use the same workspace as private cases.

![Two independently supplied documents being compared in TigerRelay](docs/screenshots/source-review.png)

## Run the demo

Use **Node.js 24.13.0**, **npm 11.6.2** and desktop Chrome. Install the dependencies and start the production preview from the repository root.

```sh
npm ci
npm run build
npm start
```

Open [TigerRelay on port 4173](http://127.0.0.1:4173/) and choose **Start with my evidence**. The optional practice library lives in **Connections**. [Full setup and troubleshooting](SETUP.md)

## A case to try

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
