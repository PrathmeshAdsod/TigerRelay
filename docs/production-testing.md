# Production testing and release sign-off

Use this runbook to qualify the commit that will be shown to judges. The credential-free gate exercises production JavaScript bundles, the real local databases and the real Firebase SDK with intercepted services. The live gate needs the owner’s Firebase project and the recording device. Record the result of each against the same Git revision.

## 1. Reproduce the credential-free release

Start in a fresh clone of the private repository. Use Node 24.13.0, npm 11.6.2 and Google Chrome. Leave Firebase configuration empty. The browser jobs create their own profiles, loopback ports and temporary databases. [Clone and browser setup](../SETUP.md)

```sh
git rev-parse HEAD
npm ci
npm run verify:release
git status --short
```

The last command should print nothing. The release command exits on its first failure. Scope a failure by rerunning the corresponding command in the table. Re-run the whole gate after a correction.

| Gate | Command | What constitutes a pass |
| --- | --- | --- |
| Contracts and persistence | `npm test` | All domain, SDK and backend tests pass. Duplicate input has one effect, superseded reviews retain their history, unavailable or stale evidence cannot verify a result, and SQLite ingestion survives a restart. |
| Deterministic evidence | `npm run benchmark` | Both expected evidence states match on all 48 synthetic cases and all 12 additional controls pass. [Counts by fixture family](evaluation.md) |
| Production packaging | `npm run build` | Strict TypeScript checks and production compilation pass. The build emits the versioned offline shell and third-party notices. |
| Portable and installed UI | `npm run test:browser` | All 12 browser groups pass, including a two-profile review handoff, offline reload and edit, independent register read, and SQLite collection. The tested screens fit all four widths and the selected axe checks pass. [Tested screens and limits](qa.md) |
| Configured production bundle | `npm run test:provider` | In the isolated fixture build, private device work sends zero cloud generations. Each of the three consented generation bodies matches the displayed request. Quota and invalid-citation failures recover. In a fresh profile, a rejected attestation exchange stops before generation. |

The repository’s **Actions → Release check → Run workflow** can repeat the credential-free gate on Ubuntu using Playwright Chromium. It runs only on manual dispatch and receives read-only repository access. For a private repository, check the account’s included Actions minutes before starting a hosted run. The local command is sufficient to reproduce the Windows/Chrome result. [GitHub-hosted runner usage](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#standard-github-hosted-runners-for-private-repositories)

## 2. Rehearse the judge’s path

Open the [AWS access investigation](https://tigerrelay.web.app/#/investigate/AR-1842) in a fresh desktop Chrome profile. No sign-in is required.

1. Open the synthetic example. Compare the production role with its staging ticket. Check the cloud-visible view, then return to the local comparison.
2. Open **Inspect AI evidence**. Run the device model on a prepared profile. Preview the cloud request and verify that only AR-1842-E01 is included. Approve once if eligible.
3. Draft a request, save a decision and receive the synthetic follow-up. It names the correct role but its approval window begins ten minutes after the grant. Verify that the new evidence reopens review.
4. Use **Compare my files** with a permitted AWS log and ticket to exercise the local import. Separately exercise the supporting DEP-001 case: capture a live response, save a decision, check while offline, reconnect and take a new reading.

## 3. Qualify live Firebase on the recording device

The [public Spark deployment](https://tigerrelay.web.app/) is active. Repeat the signed-out offline workflow with `npm run test:production`. Add `-- --cloud` to send the consented synthetic event from AR-1842 to the cloud once, compare the whole generation body to the UI preview, and verify the attestation header and SDK provenance. The test reports timing without writing prompts or tokens to disk. For recording-device checks use the [Firebase and Chrome protocol](verification.md) and the measured outcomes in [STATUS](../STATUS.md).

| Test | Evidence required to pass |
| --- | --- |
| Prepared device | Record Chrome version and actual model readiness. Run **Prepare device model** and **Interpret locally** on AR-1842. Capture genuine SDK `on_device` provenance and inspect each citation against the evidence the model received. Preserve the uncertainty stated in each result. |
| Attested cloud | On AR-1842, preview the selected records and deliberately approve. Compare the generation body with that preview and confirm exclusion of the private test note. Record genuine `in_cloud` provenance, elapsed time and evidence that the registered origin’s request was attested under enforcement. Confirm anonymous sign-in if the project requires it. |
| Independent review | Check that saving an interpretation leaves the outcome unchecked. Record a human decision. A fresh production read verifies only the observed regional cache policy. The unavailable-source case must still show an unresolved outcome. |
| Offline model | Prepare the shell and model online. Take the browser offline, reload, then run a fresh local interpretation on a case/input with no existing result. Record the returned source. Restore network and check that no cloud generation is replayed automatically. |
| Result quality | Review each cited ID and the text it supports. Count attempted, successful, failed, skipped and abstained cases for each mode. Report latency and quality only for the inputs actually evaluated. [Scoring protocol](evaluation.md) |
| Hosted origin, if selected | Repeat the configured path on the exact HTTPS origin using normal App Check, a clean browser profile and no debug token. Confirm first visit, deep link, prepared offline reload and recovery. Keep the installed service on loopback. |

## 4. Record the verdict

Use one row per executed gate or case. **Pass** requires the specified observation. **Fail** records an observed discrepancy. Use **Blocked** with the missing prerequisite when a test cannot run and **Pending** for a scheduled test.

| Commit and time zone | Environment, origin and browser | Gate, case and revision | Expected / observed | Source, latency and attestation when applicable | Result and evidence |
| --- | --- | --- | --- | --- | --- |
| _Full Git SHA and timestamp_ | _Profile, browser version, redacted project alias_ | _Gate and case/revision_ | _Expected condition and actual observation_ | _SDK source, duration, App Check status or N/A_ | _Pass / fail / blocked / pending and redacted reference_ |

If the built UI regresses, return to the last verified Git revision in a fresh checkout and repeat the gate using disposable data. For a failed live run, retain the local case and the redacted failure result, continue manual review and retry only after correcting the failing prerequisite. A passing fixture gate supports the engineering demonstration. Claim live hybrid operation in the video only after the genuine device and cloud gates pass.

After owner approval for publication, use the [submission checklist and timed script](submission.md) to verify the licensed public revision, video and judge access from a signed-out session. Keep the private baseline available until the submission revision is confirmed.
