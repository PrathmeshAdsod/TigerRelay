# Release status

**27 November 2026 · Web / Chrome.** [TigerRelay is live on Firebase Hosting](https://tigerrelay.web.app/). Project `tigerrelay` runs on Spark with billing disabled and optional AI monitoring off. Firebase Console showed the web application registered with App Check enforced for AI Logic.

Hosting version `782c80cf662a137e` serves the spiral-dot identity and redesigned workspace. In a signed-out Chrome session, the evidence chart opened its case and the offline review survived reconnection. SHA-256 digests matched the production build for all 13 application files, including the service worker. Both retired illustration URLs returned HTTP 404. The restricted-region response was checked separately.

| Area | Status | Evidence |
| --- | --- | --- |
| Builds and contracts | Passed locally | TypeScript strict checking and production compilation with Node 24.13.0 and npm 11.6.2. |
| Rules and sample evaluation | Passed | All 48 supplied cases matched the expected approval and recorded-check states. Twelve additional evidence controls passed. The rule baseline abstains on semantic interpretation. [Evaluation](docs/evaluation.md) |
| Workflow, persistence and privacy | Passed | 14 Node tests cover immutable observations, duplicate handling, stale revisions, missing records, mismatch, stale/unavailable reads, stored outcomes, scoped review files, private routing, actual SDK wire serialization and SQLite restart recovery. |
| Browser experience | Passed | 12 scenario groups in Chrome 158.0.8127.37. Two isolated browser profiles completed the handoff. A prepared production shell reloaded offline and saved an annotation. A real SQLite producer and read-only collector supplied a benign event. [QA and screenshots](docs/qa.md) |
| Accessibility and responsiveness | Passed for tested states | 24 route/width measurements at 1440, 1024, 390 and 320 CSS pixels. Five axe scans reported zero violations for the selected WCAG 2/2.1 A/AA tags. Screen-reader and native-device assessments remain unmeasured. |
| Firebase integration code | Passed against a configured production bundle with test doubles | The pinned SDK ran in a separate optimized build with isolated fixture settings. A missing device API and private local inference made zero cloud generations. Three consented generation requests matched the preview and carried the test App Check header. Quota and invalid-citation failures recovered. In a new browser session a denied App Check exchange prevented generation. Live calls in this suite: zero. |
| Genuine hybrid inference | Passed for the paired demonstration | Prepared desktop Chrome returned `on_device` on TR-001 and TR-002. With the final instructions, the local results were “planned” (3.475 s) and “not expected” (3.932 s). The former cited the operator note, the latter cited the observation and note. An attested cloud result on TR-001 returned “insufficient,” cited E01 and reported `in_cloud`. The outcome stayed unchecked. Timings are individual UI observations. [Evaluation](docs/evaluation.md) |
| Signed-out production check | Passed | The redesign release passed chart navigation, offline reload, human review, separate register read and reconnect on the live origin. The release smoke test made zero model calls. In the preceding live integration test, one real consented request matched the preview body, carried App Check and returned a validated result in 4.978 s. |
| Free-tier availability | Passed for tested routes | The live endpoint allowed cloud access from the test location. Firebase Hosting’s restrictive geographic test variants for France, Switzerland and the UK returned ineligible. The cloud client checks the uncached response before requesting attestation. [Hosting setup](SETUP.md#production-hosting) |
| Offline model inference | Awaiting a disconnected run on a prepared profile | The signed-out offline shell and manual workflow passed. The separate automated Chrome profile reported its device model unavailable. A fresh device generation after disconnecting the already-prepared interactive profile remains unverified. |
| Connectors and submission | Local collector verified; competition release pending | The installed connector reads the fixed synthetic SQLite source. Real defensive observations enter through bounded file import. The source repository is private. Public source, final video and Devpost submission remain pending. |

## Remaining competition gates

1. If the recording claims disconnected Nano inference, verify a fresh generation on the prepared recording profile with its tab offline. The app’s offline manual review already passed.
2. Record the genuine TR-001 on-device and cloud results, compare TR-002, and show how a separate source read changes the review outcome.
3. Publish the licensed judged revision after owner approval. Record and publish the English demonstration, verify the public links signed out, and complete the participant’s Devpost attestations. The deadline is **1 December 2026 at 03:30 IST**. [Submission plan and official sources](docs/submission.md)

## Reproduction notes

Use the [setup guide](SETUP.md) for the portable and installed profiles. Run `npm run verify:release` to repeat all five local release stages. The [production testing runbook](docs/production-testing.md) includes pass conditions, the recording-device protocol and the release evidence fields. The [GitHub repository](https://github.com/PrathmeshAdsod/TigerRelay) is private during integration preparation.

On 27 November 2026, a fresh HTTPS clone of the [private release commit](https://github.com/PrathmeshAdsod/TigerRelay/commit/e5f67caf63e06e5996c8e94602b71f303dcc3b14) passed `npm ci` and `npm run verify:release` on Windows with Chrome 158.0.8127.37. All five stages exited successfully. The two browser suites ran against production bundles, including the denied-attestation test, and the checkout finished clean. npm reported zero known vulnerabilities at installation time. The on-demand Ubuntu workflow is available for a separate hosted run.

The earlier clean-checkout rehearsal at `c47a80c` also exercised the standalone sample producer. npm emitted an optional peer-resolution warning for Vite’s Node types, Rollup discarded two upstream optimization comments, and Node labelled its bundled SQLite API experimental.
