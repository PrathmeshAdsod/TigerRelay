# TigerRelay

TigerRelay helps the engineer on call answer a specific question after someone grants AWS access. **Did the approved change ticket cover the role, policy, account and time of the actual grant?** Bring a CloudTrail log and a ticket export. The browser compares their fields and keeps a cited decision that the next shift can reopen when more evidence arrives.

**[Try the access investigation](https://tigerrelay.web.app/#/investigate/AR-1842)** in desktop Chrome. Choose **Open synthetic investigation**. Judges can try the entire review without credentials. To review your own authorized files, choose **Compare my files** on the [workspace overview](https://tigerrelay.web.app/).

![TigerRelay access investigation comparing the observed production role with the staging role in the ticket](docs/screenshots/access-review.png)

## Run the demo

Use **Node.js 24.13.0**, **npm 11.6.2** and desktop Chrome. Install the dependencies and start the production preview from the repository root.

```sh
npm ci
npm run build
npm start
```

Open [TigerRelay on port 4173](http://127.0.0.1:4173/) and choose **Investigate example**. The optional practice library lives in **Connections**. [Full setup and troubleshooting](SETUP.md)

## A case to try

1. Open the synthetic AWS access investigation. At 08:41 UTC, a policy was attached to `billing-export-prod`. The ticket names `billing-export-stage`. Select **Differences only** and inspect the sources.
2. Switch to **Cloud-visible evidence**. The shareable synthetic event establishes the attachment. The ticket and operator note stay on the device. **Inspect AI evidence** opens optional device and cloud interpretations with evidence citations.
3. Choose **Prepare a decision** and **Draft request from evidence**, edit the request and save. Receive the synthetic follow-up. It names the production role, but its approval began at 08:51 UTC. The case reopens and preserves the earlier decision.
4. To use your own files, import a native CloudTrail JSON log containing a successful IAM `AttachRolePolicy` and optionally a ticket in the documented JSON format. The form provides a template. A match describes the supplied fields. Ticket authenticity, subsequent policy changes and current effective permissions require their own evidence. [AWS event format](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-record-contents.html) · [IAM operation](https://docs.aws.amazon.com/IAM/latest/APIReference/API_AttachRolePolicy.html)

The supporting [deployment case](https://tigerrelay.web.app/#/investigate/DEP-001) reads TigerRelay’s actual Firebase Hosting cache policy. [Judge instructions](docs/submission.md)

## Where the data goes

| Path | Data and authority |
| --- | --- |
| Portable workspace | Cases, decisions and the synthetic review register persist in IndexedDB for that browser profile and origin. After the first production load, **Settings → Offline shell ready** indicates that the app can reopen offline. |
| Installed collector | Run `npm run start:installed` after building. Open [the installed workspace](http://127.0.0.1:4317/). A loopback service reads a fixed local sample journal into SQLite. Run `npm run sample:emit` from a second terminal to append an event with the browser closed. |
| Imported evidence | **Compare my files** accepts an AWS log and optional ticket. **Evidence → Import observation** also accepts a bounded observation export. Operator text, imported evidence and accepted reviewer responses stay local. [Example observation](public/sample-import.json) |
| Firebase AI Logic | The device route requires a synthetic probe to return on-device provenance before receiving private context. Cloud review accepts only allowlisted synthetic catalog fields after explicit consent. Real AWS imports, tickets, annotations and live Hosting readings stay local. The case retains the reported source and validated evidence references. The manual workflow makes no provider requests. |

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
