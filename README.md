# TigerRelay

TigerRelay helps small teams investigate security alerts, keep sensitive evidence on their device and verify the outcome. When a vendor warning arrives or someone changes access, TigerRelay gives the team one case for the original evidence, the human decision and the fresh observation that supports it.

[Open TigerRelay](https://tigerrelay.web.app/) · [Watch the 2:51 demo](https://www.youtube.com/watch?v=lUPCB8xmF8k) · [Devpost entry](https://devpost.com/software/tigerrelay) · [Setup guide](SETUP.md)

## Who it’s for

| Ideal customer | When they reach for TigerRelay | What they need to establish |
| --- | --- | --- |
| Independent developer or technical founder | A dependency advisory lands while customers are using their app. | Whether the release customers reach actually contains the affected component. |
| Small agency maintainer | A client asks whether a security fix reached a managed application. | Which build was checked and what evidence supports the answer. |
| Small-business operations lead working with an IT contractor | A review turns up an unexpected access grant. | Whether the audit record matches the approval and which fresh records are still needed. |

## Try it without an account

Open [Security Watch](https://tigerrelay.web.app/) in desktop Chrome. Choose **Check PDF reader** for the live investigation or **Start with my evidence** to open a private case with your own files. Both support manual review. A compatible Chrome device is required for the optional on-device model.

## Investigate a real release

![Security watch with its source checks and investigation queue](docs/screenshots/landing.png)

Open **Security watch** and choose **Check PDF reader**. TigerRelay uses PDF.js to extract text from uploaded PDFs. The case retrieves Mozilla’s published security advisory and the PDF.js versions recorded in the running release’s build inventory. Each observation has a source and a time. You can also check a local npm v2/v3 lockfile in desktop Chrome. The file stays on your device. [Open TigerRelay](https://tigerrelay.web.app/) · [Mozilla advisory](https://github.com/mozilla/pdf.js/security/advisories/GHSA-wgrm-67xf-hhpq)

1. Open **Compare the two published releases** and **Read release manifests**. React-PDF 7.7.2 and 7.7.3 declared the same PDF.js dependency. The maintainer changed the wrapper in 7.7.3. [Wrapper release](https://github.com/wojtekmaj/react-pdf/releases/tag/v7.7.3)
2. Choose **Identify deployed reader**. TigerRelay compares the served page's entry reference and the actual reader and library bytes against its build manifest. The result identifies the direct PDF.js path used by this release. A connected user lockfile establishes inventory scope only.
3. Add an optional private workflow note, then open **Review with hybrid AI**. Inspect the two fixed public summaries and approve their exact request. Cloud Gemini compares the guidance and asks a deployment question. **Prepare device model → Select relevant context** matches the question to local evidence. The case quotes the original records and reports each SDK source.
4. **Review case → Record review → Verify against fresh sources**. With only the inventory the deployed-release check stays **Unknown**. A matching release, dependency, advisory and fresh reads can yield **Verified**. Changed evidence reopens the decision.

## Investigate an access grant

Choose **Compare AWS files** to import an authorized CloudTrail log and, optionally, an approval ticket. TigerRelay compares the account, IAM role, policy and approval window. A new ticket adds a revision. The file snapshot cannot establish present-day AWS permissions. This path uses no AWS account connection.

Choose **Open synthetic AWS case** for an explicitly labelled exercise. The on-device model can see the private maintenance context and the grant. With consent, the cloud model receives the previewed synthetic grant alone. Inspect each model’s citations and actual SDK-reported source. The live advisory and private imported records stay outside this cloud route.

## Investigate your own evidence

Open **Security watch → Start with my evidence** without signing in. For example, compare the access level an owner approved in a PDF with the level shown in a screenshot. Paste a message or choose a TXT, Markdown, CSV, text PDF, PNG, JPEG or WebP file. Check the extracted wording, open your case and pin the relevant passage from each source. **Record next step** saves the reviewer’s decision. **Add evidence** lets you bring a later record into the same investigation. Return to **Security watch → Investigations** in the same browser profile to reopen the case.

## Monitoring and storage

The installed service checks the public advisory against its configured local lockfile and reads TigerRelay’s own Firebase cache policy at startup and every 15 minutes while the service and machine are running. It records changes in SQLite while Chrome is closed. The portable web app reads on demand and stores cases in IndexedDB. The sample journal is a separate rehearsal source. [Setup and source scope](SETUP.md)

The installed collector is read-only. A human records the decision and performs any administrative changes separately. Fresh source observations determine whether TigerRelay can verify the reviewed condition.

## Run the demo

Use **Node.js 24.13.0**, **npm 11.6.2** and desktop Chrome. Install the dependencies and start the production preview from the repository root.

```sh
npm ci
npm run build
npm start
```

Open [Security watch on port 4173](http://127.0.0.1:4173/) and choose **Check PDF reader**. [Full setup and troubleshooting](SETUP.md)

## Where the data goes

| Path | Data and authority |
| --- | --- |
| Portable workspace | Cases, decisions and the synthetic review register persist in IndexedDB for that browser profile and origin. After the first production load, **Settings → Offline shell ready** indicates that the app can reopen offline. |
| Installed collector | Run `npm run start:installed` after building. Open [the installed workspace](http://127.0.0.1:4317/). The loopback service checks the advisory, local inventory and Hosting source. It also supports a separate synthetic journal. Run `npm run sample:emit` from a second terminal to append an event with the browser closed. |
| Imported evidence | **Start with my evidence** reads private excerpts locally. **Compare AWS files** accepts an AWS log and optional ticket. **Evidence → Import observation** also accepts a bounded observation export. Operator text, imported evidence and accepted reviewer responses stay local. [Example observation](public/sample-import.json) |
| Firebase AI Logic | The device route requires a synthetic probe to return on-device provenance before receiving private context. Cloud review accepts the two fixed public vendor summaries for the PDF case, or selected curated synthetic catalog fields for practice cases, after explicit consent. Real messages, documents, screenshots, AWS imports, tickets, annotations and live Hosting readings stay local. The document and OCR readers download their software from the app’s own origin on first use. The case retains the reported source and validated evidence references. The manual workflow makes no provider requests. |

## Verify a release

```sh
npm run verify:release
```

Run this gate from a clean, credential-free checkout. All **48** fixtures matched their expected approval and register states. The provider regression uses the real SDK with intercepted responses. On the public site, Chrome also completed genuine on-device inference and an attested Gemini 3.5 Flash-Lite request. [Evaluation](docs/evaluation.md) · [Browser QA](docs/qa.md) · [Production checks](docs/production-testing.md)

Production uses Firebase Hosting on Spark with billing disabled. Cloud review requires consent and enforced App Check. On-device availability varies by Chrome profile and hardware. The manual investigation works independently of both models. [Deployment setup](SETUP.md#production-hosting) · [Firebase verification](docs/verification.md)

## Repository guide

| Resource | Use it for |
| --- | --- |
| [SETUP.md](SETUP.md) | Public clone, pinned tools, both profiles, retention, offline use and troubleshooting |
| [Production testing](docs/production-testing.md) | Reproduce a clean release, record live results and decide which demo claims are supported |
| [STATUS.md](STATUS.md) | Measured behavior and outstanding release gates |
| [Submission record](docs/submission.md) | Judging rubric, project walkthrough and release links |
| [src/](src/) · [server/](server/) · [tests/](tests/) | React workspace and evidence rules, local collector, regression suites and fixture labels |

TigerRelay is licensed under the [Apache License 2.0](LICENSE). Bundled fonts, icons and dependencies have [third-party notices](THIRD_PARTY_NOTICES.md).
