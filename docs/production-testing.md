# Production testing and release sign-off

## Judge walkthrough

Start at [Security watch](https://tigerrelay.web.app/) in Chrome. Choose **Check PDF reader**. Read the two published React-PDF manifests, inspect the upstream release note, and investigate which integration the served app uses.

1. Record a decision before identifying the running reader. Verify it and observe **Unknown**.
2. Identify the deployed reader. The new record reopens review. Add a private workflow note.
3. In the relay, inspect the exact public-only packet and approve it. Record the cloud source, its citations and its local question. Use a prepared device model to select the private evidence. Record its actual source. If either provider is unavailable, record that result.
4. Record a fresh review and verify it. Inspect the hash of the served reader and PDF module, the inventory and advisory scope. Reload the case. The production test repeats the manual path signed out.

The local Chrome regression alters the returned build digest on a controlled transport and confirms that verification reopens the case. The production run uses the actual sources. The commands below also cover earlier workspaces.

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

Open the [campaign example](https://tigerrelay.web.app/#/investigate/ST-OFFER) in a fresh desktop Chrome profile. No credentials are required.

1. Compare the original client message with the flyer proof. Inspect the device and cloud evidence and follow the citations on supported hardware.
2. Draft the next question, record it, then reveal the corrected proof. Verify that the original decision remains in Activity.
3. Create a new private case from a previously unseen PDF and screenshot. Confirm the readback, compare the wording and pin two exact passages. Check that private cases have no cloud generation control.
4. Exercise the separate AWS scope mismatch and late ticket under **Technical investigations**. The first-party deployment case supports independent reads, including offline failure and recovery.

## 3. Qualify live Firebase on the recording device

The [public Spark deployment](https://tigerrelay.web.app/) is active. Repeat the signed-out offline workflow with `npm run test:production`. Add `-- --cloud` to send the consented synthetic flyer from ST-OFFER to the cloud once, compare the whole generation body to the UI preview, and verify the attestation header and SDK provenance. The test reports timing without writing prompts or tokens to disk. For recording-device checks use the [Firebase and Chrome protocol](verification.md) and the measured outcomes in [STATUS](../STATUS.md).

| Test | Evidence required to pass |
| --- | --- |
| Prepared device | Record Chrome version and actual model readiness. Run **Prepare device model** and **Interpret locally** on ST-OFFER. Capture genuine SDK `on_device` provenance and inspect each citation against the evidence the model received. Preserve the uncertainty stated in each result. |
| Attested cloud | On ST-OFFER, preview the selected records and deliberately approve. Compare the generation body with that preview and confirm exclusion of the private test note. Record genuine `in_cloud` provenance, elapsed time and evidence that the registered origin’s request was attested under enforcement. Confirm anonymous sign-in if the project requires it. |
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
