# TigerRelay submission draft

**Draft for owner review.** The current entry leads with AWS access review. The earlier 2:48 deployment film is archived. The outline below describes the revised demonstration.

**Target:** #BuildHybridAI 2026, Web / Chrome. Submit by **1 December 2026 at 03:30 IST** (30 November at 14:00 PST / 22:00 UTC). Judging runs 10–16 December Pacific time. The rules first check eligibility and viability, then score each of four equally weighted criteria from 1 to 5. Ties use the criteria in listed order. Finish the recording and publish the exact judged revision before the deadline. [Official rules, sections 4, 6–8](https://firebasehybridaihackathon.devpost.com/rules)

## Description for Devpost

A platform engineer sees that a policy was attached to a production role. Someone points to an approved ticket. Before closing the review, the engineer needs to know what the ticket actually covered and whether approval existed at the time. TigerRelay compares the AWS CloudTrail event with the supplied ticket, keeps the private explanation on the device and preserves what the engineer knew at each decision.

The judge case is explicitly synthetic. Engineers can also import their own authorized CloudTrail logs and tickets into the same comparison. Firebase AI Logic lets the device interpret private context. A reviewer may authorize a separate cloud interpretation of a fixed synthetic event. Each model result identifies its source and cites the evidence it received. Field comparison and human review work independently of model availability.

## Testing instructions for the entry form

1. Open the [access investigation](https://tigerrelay.web.app/#/investigate/AR-1842) in desktop Chrome. Choose **Open synthetic investigation**. Each browser profile has its own workspace. No login is required.
2. Select **Differences only**. Compare the production role with the staging role. Open each source. Switch to **Cloud-visible evidence** to inspect the scope of the prospective cloud request.
3. Choose **Inspect AI evidence**. On a prepared Chrome profile, select **Prepare device model** and **Interpret locally**. Where unpaid Gemini is available, preview the exact synthetic request and approve one cloud review. Inspect both interpretations and their citations.
4. Select **Prepare a decision → Draft request from evidence**, edit the request and save. Choose **Receive the follow-up ticket (synthetic)**. The corrected ticket names production, but it was approved ten minutes after access was granted. Inspect **Activity** to see the earlier decision.
5. The home screen also supports real AWS log and ticket files via **Compare my files**. The form links a ticket template. For a live source check without private customer data, open the supporting Firebase Hosting case and capture the public response.

## Judging and recording plan

The viability screen comes first. The four judging criteria carry equal weight. Judges may evaluate the submitted materials without opening the app. Aim for 2:40 with English narration, captions and the actual model output from the recording session. [Official judging rules](https://firebasehybridaihackathon.devpost.com/rules)

| Time | What the viewer sees | Judging criterion |
| --- | --- | --- |
| 0:00–0:25 | A production grant and the approved staging ticket. Introduce the engineer who must decide if the change was covered. | Potential impact |
| 0:25–0:55 | Compare the role, account, policy and time. Click through to the two sources. | Design |
| 0:55–1:45 | Read the private maintenance note on device. Show a genuine cited interpretation, the exact outgoing synthetic event and what the cloud can infer from it. | Technological implementation and quality of the idea |
| 1:45–2:25 | Draft the evidence request and receive the second ticket. Reveal its timestamp. Reopen the decision history. | Design and technological implementation |
| 2:25–2:40 | Show where a team brings its own authorized files. Close on what evidence is still needed to clear the grant. | Potential impact |

The archived deployment film demonstrates a different workflow. Customer demand, time saved and independent user success rates are unmeasured. [Release evidence](../STATUS.md)

## Owner’s release fields

- Verify entrant/team/organization, country, eligibility, actual start date and whether this was a new or substantially updated project. Disclose pre-existing work and summarize what was built during the contest. Only the entrant can complete their personal attestations. [Official rules](https://firebasehybridaihackathon.devpost.com/rules)
- Provide the public GitHub or GitLab URL and the OSS license URL at the judged revision. Include all source, authorized assets, reproducible setup and clean local testing directions. Re-run the installation against that revision.
- The working repository stays private until the owner chooses the publication time. The existing Git history includes an author or committer email outside GitHub’s no-reply domain. Check the history as well as tracked files before changing visibility.
- Attach a **public YouTube** recording with English audio or subtitles. Show the real Web project functioning and keep it within three minutes. Supply the project description and maintain free test access through the end of judging. Hosting is encouraged and optional. [Submission requirements](https://firebasehybridaihackathon.devpost.com/rules)
- Supply a functioning demo or test build for judges, with the README's exact steps and supported Chrome requirements. A public video can demonstrate a real account-backed test without sharing a private debug token. Any optional hosted demo needs a tested origin and working App Check.
- Before publishing, inspect the release and recording for production keys, private tokens, personal data, raw evidence, unsupported claims and third-party rights. Confirm source and license URLs and the public video while signed out.
