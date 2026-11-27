# TigerRelay submission draft

**Draft for owner review.** The current entry leads with the watched delivery folder. The earlier 2:48 deployment film is archived. The outline below describes the revised demonstration.

**Target:** #BuildHybridAI 2026, Web / Chrome. Submit by **1 December 2026 at 03:30 IST** (30 November at 14:00 PST / 22:00 UTC). Judging runs 10–16 December Pacific time. The rules first check eligibility and viability, then score each of four equally weighted criteria from 1 to 5. Ties use the criteria in listed order. Finish the recording and publish the exact judged revision before the deadline. [Official rules, sections 4, 6–8](https://firebasehybridaihackathon.devpost.com/rules)

## Description for Devpost

A small creative team has the signed-off file and the folder it will send to a client or printer. The filenames can match while the contents differ. In the example, a later export advertises a ₹1,499 workshop after the client signed off on ₹999. The job is to catch a switched version before someone sends it and give the reviewer enough context to fix it. Review and approval are established creative workflows. We have not yet independently measured how often teams experience this issue or would pay for this approach. [Adobe's review workflow](https://helpx.adobe.com/express/web/invite-collaborate/review-and-approve.html)

TigerRelay watches a designated pair of folders. Matching files pass automatically. A missing or changed file holds the whole handoff. The optional Firebase on-device model reads the changed documents and explains the difference. On the curated example, a reviewer can send an exact synthetic excerpt to the cloud and see what that excerpt alone establishes. After a person replaces the wrong file, the watcher checks again. Download performs another read and creates a ZIP containing the matching outgoing bytes and their hash receipt.

## Testing instructions for the entry form

1. Open the [handoff desk](https://tigerrelay.web.app/#/proofs) in desktop Chrome, signed out. Choose **Try a practice handoff**. One of the two documents differs. Static synthetic wording lives in real browser-local files.
2. On a compatible device, **Enable on-device briefs** starts automatic private readings for this session. **Inspect changed copies** opens the two sources. For the curated flyer, use **Inspect AI evidence** to preview and consent to a separate cloud reading. Read its citations. Private jobs have no cloud generation path.
3. Return to **Handoff desk** and choose **Save corrected flyer**. Wait for the next scheduled scan. **Download checked ZIP** reads the files again. Open the ZIP, inspect the flyer and compare its receipt. Save the alternate flyer to reopen the exception.
4. For an independent test, extract **Download starter folder** or provide your own folder with matching filenames under `approved` and `outgoing`. Choose it using the native picker and change an outgoing file in your ordinary editor. Keep the tab open for the hosted watch.
5. For browser-closed collection, follow the [installed setup](../SETUP.md#3-run-the-installed-collector). Close the service tab, edit a file in its designated local folder, let the service run, then reopen the desk and inspect the history.

## Judging and recording plan

| Time | What the viewer sees | Criterion |
| --- | --- | --- |
| 0:00–0:25 | A producer is about to send two files to a printer. The approved and outgoing flyers have the same filename. Show the two prices and the consequence of sending the wrong one. | Potential impact |
| 0:25–0:55 | Connect the folder and show the two real file states. The venue note passes. The flyer holds the whole package. | Design |
| 0:55–1:40 | Show a live device brief and its source wording. Preview the fixed synthetic cloud excerpt, run it, and compare the conclusions. Show the model provenance. | Technological implementation and quality of the idea |
| 1:40–2:15 | Save the corrected proof. Wait for an actual check. Open the resulting ZIP and receipt. | Design and implementation |
| 2:15–2:40 | Show the installed service history after files changed while its tab was closed. State the service and file-permission requirements. | Impact and implementation |

The previous 2:48 film documents a deployment check. The revised film still needs recording and publication. [Official judging criteria and submission requirements](https://firebasehybridaihackathon.devpost.com/rules)

## Owner’s release fields

- Verify entrant/team/organization, country, eligibility, actual start date and whether this was a new or substantially updated project. Disclose pre-existing work and summarize what was built during the contest. Only the entrant can complete their personal attestations. [Official rules](https://firebasehybridaihackathon.devpost.com/rules)
- Provide the public GitHub or GitLab URL and the OSS license URL at the judged revision. Include all source, authorized assets, reproducible setup and clean local testing directions. Re-run the installation against that revision.
- The working repository stays private until the owner chooses the publication time. The existing Git history includes an author or committer email outside GitHub’s no-reply domain. Check the history as well as tracked files before changing visibility.
- Attach a **public YouTube** recording with English audio or subtitles. Show the real Web project functioning and keep it within three minutes. Supply the project description and maintain free test access through the end of judging. Hosting is encouraged and optional. [Submission requirements](https://firebasehybridaihackathon.devpost.com/rules)
- Supply a functioning demo or test build for judges, with the README's exact steps and supported Chrome requirements. A public video can demonstrate a real account-backed test without sharing a private debug token. Any optional hosted demo needs a tested origin and working App Check.
- Before publishing, inspect the release and recording for production keys, private tokens, personal data, raw evidence, unsupported claims and third-party rights. Confirm source and license URLs and the public video while signed out.
