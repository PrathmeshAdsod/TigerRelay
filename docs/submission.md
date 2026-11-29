# TigerRelay submission record

**Target** is #BuildHybridAI 2026, Web / Chrome. The submission deadline is 1 December 2026 at 03:30 IST. The working repository is private pending the owner’s release decision. [Official rules](https://firebasehybridaihackathon.devpost.com/rules)

## Problem and story

A developer tells the business owner that a PDF reader fix has shipped. The owner needs to know whether that fix covers the page customers use to submit documents. React-PDF published two releases that declared the same PDF.js version, yet one changed the wrapper's security behavior. A dependency alert alone cannot identify the path that handles uploads. [Maintainer's release](https://github.com/wojtekmaj/react-pdf/releases/tag/v7.7.3)

## Try the case signed out

Open **Check PDF reader** on [Security watch](https://tigerrelay.web.app/). Compare the two upstream manifests. Try recording a review and verifying before identifying the deployed reader. The result is **Unknown**. Use **Identify deployed reader** to read the served build. This new evidence reopens review. Add a private note about the workflow you are investigating.

Open **Review with hybrid AI**. Preview the public-only request, approve it and choose **Compare public guidance**. Prepare the supported device model and select relevant context. Inspect the cloud's question and the original records selected locally. Record a new decision, verify and inspect the digest and timestamp. The verification covers the served build at this origin. Uploaded lockfiles and operator statements cannot establish a customer deployment.

## Film outline · 2 minutes 45 seconds

| Time | What the judge sees |
| --- | --- |
| 0:00–0:20 | Two maintainer manifests agree on the dependency. The release note says the wrapper changed. Ask which fix applies to the upload page. |
| 0:20–0:45 | Open the exact approved public packet. Show the actual cloud comparison, citations and question. |
| 0:45–1:10 | Record a review with only the inventory. Show the fresh check returning Unknown. |
| 1:10–1:45 | Identify the running release. Show the case reopening, the direct import and the local note. Run the device model and show its source and selected original text. |
| 1:45–2:20 | Review the new evidence. Read the advisory, served page and asset bytes again. Show the scoped result and its time. |
| 2:20–2:45 | Show what changes if a source is missing. Give only independently observed user results if available. |

## What judges can evaluate

The four scores are equally weighted. [Official rules](https://firebasehybridaihackathon.devpost.com/rules)

| Criterion | Evidence |
| --- | --- |
| Technological Implementation | One real investigation links the cloud question to the local model input. SDK provenance, cited evidence, human review and fresh release verification are observable separately. |
| Design | One signed-out path supports an unresolved result, a new observation, a reopened review and verification. A first-time external walkthrough is pending. |
| Potential Impact | The two public releases expose an ambiguity in version-only triage. An independent operator trial is still needed to establish practical benefit. [Trial protocol](evaluation.md#independent-operator-trial) |
| Quality of the Idea | Public vendor guidance can be compared without disclosing the customer's environment. Private context can answer the resulting question. Closure requires independent evidence. |

Devpost recorded the Web (Chrome) entry on 29 November 2026. The completed film runs 2 minutes 51 seconds and uses the hosted investigation. The archived Morning Handoff film describes an earlier release. [Watch the final film](https://www.youtube.com/watch?v=lUPCB8xmF8k) · [Devpost](https://devpost.com/software/tigerrelay)

## Owner’s release fields

- Verify entrant/team/organization, country, eligibility, actual start date and whether this was a new or substantially updated project. Disclose pre-existing work and summarize what was built during the contest. Only the entrant can complete their personal attestations. [Official rules](https://firebasehybridaihackathon.devpost.com/rules)
- Provide the public GitHub or GitLab URL and the OSS license URL at the judged revision. Include all source, authorized assets, reproducible setup and clean local testing directions. Re-run the installation against that revision.
- The working repository stays private until the owner chooses the publication time. The existing Git history includes an author or committer email outside GitHub’s no-reply domain. Check the history as well as tracked files before changing visibility.
- Attach a **public YouTube** recording with English audio or subtitles. Show the real Web project functioning and keep it within three minutes. Supply the project description and maintain free test access through the end of judging. Hosting is encouraged and optional. [Submission requirements](https://firebasehybridaihackathon.devpost.com/rules)
- Supply a functioning demo or test build for judges, with the README's exact steps and supported Chrome requirements. A public video can demonstrate a real account-backed test without sharing a private debug token. Any optional hosted demo needs a tested origin and working App Check.
- Before publishing, inspect the release and recording for production keys, private tokens, personal data, raw evidence, unsupported claims and third-party rights. Confirm source and license URLs and the public video while signed out.
