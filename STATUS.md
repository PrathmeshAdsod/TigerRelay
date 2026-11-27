# Local release status

**27 November 2026 · Web / Chrome · Phase 1 local build.** The manual investigation, collection, handoff and independent verification workflows run without credentials. Real Firebase inference and attestation remain the release gates for the hackathon.

| Area | Status | Evidence |
| --- | --- | --- |
| Builds and contracts | Passed locally | TypeScript strict checking and production compilation with Node 24.13.0 and npm 11.6.2. |
| Rules and sample evaluation | Passed | All 48 supplied cases matched the expected approval and recorded-check states. Twelve additional evidence controls passed. The rule baseline abstains on semantic interpretation. [Evaluation](docs/evaluation.md) |
| Workflow, persistence and privacy | Passed | 14 Node tests cover immutable observations, duplicate handling, stale revisions, missing records, mismatch, stale/unavailable reads, stored outcomes, scoped review files, private routing, actual SDK wire serialization and SQLite restart recovery. |
| Browser experience | Passed | 12 scenario groups in Chrome 158.0.8127.37. Two isolated browser profiles completed the handoff. A prepared production shell reloaded offline and saved an annotation. A real SQLite producer and read-only collector supplied a benign event. [QA and screenshots](docs/qa.md) |
| Accessibility and responsiveness | Passed for tested states | 24 route/width measurements at 1440, 1024, 390 and 320 CSS pixels. Five axe scans reported zero violations for the selected WCAG 2/2.1 A/AA tags. Screen-reader and native-device assessments remain unmeasured. |
| Firebase integration code | Passed against a configured production bundle with test doubles | The pinned SDK ran in a separate optimized build with isolated fixture settings. A missing device API and private local inference made zero cloud generations. Three consented generation requests matched the preview and carried the test App Check header. Quota and invalid-citation failures recovered. In a new browser session a denied App Check exchange prevented generation. Live calls in this suite: zero. |
| Genuine hybrid inference and App Check | **BLOCKED** | No owner Firebase configuration, enrolled origin, eligible quota or qualified device/model was supplied. Live local/cloud generations, live attestation, optional anonymous sign-in, offline Nano, semantic quality and model latency remain unmeasured. [Qualification procedure](docs/verification.md) |
| External integrations and release | Deferred | The installed connector supports the fixed synthetic SQLite source. Real defensive data enters through authorized bounded file import. A live Wazuh connection, hosted deployment, public repo, recording and submission have not been performed. |

## Remaining competition gates

1. Confirm a dedicated owned Spark project, free-model eligibility, origin registration and enforced App Check. Configure public settings privately as documented. Test on the desktop Chrome device to be used for recording.
2. On TR-001, record a genuine on-device result with private context and a genuine approved cloud result. Capture SDK provenance, input scope, valid citations, latency and the actual App Check outcome. Compare TR-002, then repeat the prepared-device offline check.
3. Publish the licensed judged revision after owner approval. Record and publish the English demonstration, verify the public links signed out, and complete the participant’s Devpost attestations. The deadline is **1 December 2026 at 03:30 IST**. [Submission plan and official sources](docs/submission.md)

## Reproduction notes

Use the [setup guide](SETUP.md) for the portable and installed profiles. Run `npm run verify:release` to repeat all five local release stages. The [production testing runbook](docs/production-testing.md) includes pass conditions, the recording-device protocol and the release evidence fields. The [GitHub repository](https://github.com/PrathmeshAdsod/TigerRelay) is private during integration preparation.

On 27 November 2026, a fresh HTTPS clone of the [private release commit](https://github.com/PrathmeshAdsod/TigerRelay/commit/e5f67caf63e06e5996c8e94602b71f303dcc3b14) passed `npm ci` and `npm run verify:release` on Windows with Chrome 158.0.8127.37. All five stages exited successfully. The two browser suites ran against production bundles, including the denied-attestation test, and the checkout finished clean. npm reported zero known vulnerabilities at installation time. The on-demand Ubuntu workflow is available for a separate hosted run.

The earlier clean-checkout rehearsal at `c47a80c` also exercised the standalone sample producer. npm emitted an optional peer-resolution warning for Vite’s Node types, Rollup discarded two upstream optimization comments, and Node labelled its bundled SQLite API experimental.
