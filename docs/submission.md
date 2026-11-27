# TigerRelay submission draft

**Draft status.** The description and outline below describe the archived deployment walkthrough. The [handoff review](handoff-review.md) identifies the security investigation to demonstrate and the cloud-policy change needed before preparing the final competition entry.

**Target:** #BuildHybridAI 2026, Web / Chrome. Submit by **1 December 2026 at 03:30 IST** (30 November at 14:00 PST / 22:00 UTC). Judging runs 10–16 December Pacific time. The rules first check eligibility and viability, then score each of four equally weighted criteria from 1 to 5. Ties use the criteria in listed order. Finish the recording and publish the exact judged revision before the deadline. [Official rules, sections 4, 6–8](https://firebasehybridaihackathon.devpost.com/rules)

## Description for Devpost

When a production change reaches the next shift, the ticket explains the intention. The on-call engineer still needs to establish which setting reached users and what evidence is safe to share. TigerRelay connects that decision to original records and a fresh read of the running system.

Our working case concerns TigerRelay’s own regional AI availability endpoint. Firebase serves different availability responses by location. A cached response could be reused for the wrong visitor. Open the committed policy, inspect an earlier response, and take a fresh reading. Keep your observations on the device. Firebase AI Logic can interpret the full timeline locally. With explicit consent, the cloud can interpret the committed release fields. A human decides whether to close the review. A separate HTTPS read determines the observed outcome.

## Testing instructions for the entry form

Open the [hosted deployment case](https://tigerrelay.web.app/#/investigate/DEP-001) in desktop Chrome. The app is public and free. No credentials are required. Each browser profile gets an independent workspace. If you previously removed DEP-001, choose **Open deployment case** to restore its original evidence.

1. Choose **Capture live response**. Compare the timestamp, HTTP status and cache directives with the versioned configuration. A fresh read requires an internet connection.
2. Add a private observation in your own words. Open **Inspect relay**. In a supported Chrome profile with Gemini Nano available, prepare the model and choose **Interpret locally**. Inspect the SDK source and citation in the case file.
3. In a region eligible for the unpaid Gemini tier, expand **Exact outgoing request body**, approve the release request and choose **Continue with cloud review**. Only DEP-001-E01 is eligible. The live readings, operator note and review rationale stay local. The manual check works independently of model availability.
4. Choose **Review case**, select **Record review**, enter your rationale, save and choose **Check live policy**. TigerRelay reads production again. **Verified** means that this request received an HTTP 200 JSON response with both private and no-store cache directives. It does not establish approval, global behavior, or the state at another time.

## Judging and recording plan

The viability screen comes first. Each remaining criterion carries 25%. Judges can evaluate the submitted materials without opening the app. Target about 2:40 with English narration or subtitles. Record the actual output on the recording day. [Judging and testing rules](https://firebasehybridaihackathon.devpost.com/rules)

| Time | What to show | Judging criterion |
| --- | --- | --- |
| 0:00–0:25 | The handoff question, the real commit, and the earlier timestamped response. Explain why regional responses should not be reused for another visitor. | Potential impact |
| 0:25–0:55 | Capture a current response and open the private local note. Show the source and the recorded timestamp. | Design |
| 0:55–1:45 | Run on-device inference and select a citation. Preview the cloud input, show what was excluded, then show the genuine cloud result and SDK provenance. | Technological implementation and quality of the idea |
| 1:45–2:25 | Record a human decision. Capture the separate fresh production check. Show the exact condition, actual outcome, time and history. | Design and technological implementation |
| 2:25–2:40 | Explain what the next engineer can independently repeat. Point to the live link and licensed source once public. | Potential impact |

In the 27 November rehearsal, the prepared Chrome profile returned an on-device finding that cited the fresh response. A signed-out cloud run cited only the eligible Git record. The post-review outcome came from the independent HTTP check. [Measured results](../STATUS.md)

If the device or cloud service is unavailable during rehearsal, capture its actual availability and repeat on supported hardware when ready. Product impact and willingness to pay have not been measured with customers. The case provides a repeatable engineering demonstration.

## Owner’s release fields

- Verify entrant/team/organization, country, eligibility, actual start date and whether this was a new or substantially updated project. Disclose pre-existing work and summarize what was built during the contest. Only the entrant can complete their personal attestations. [Official rules](https://firebasehybridaihackathon.devpost.com/rules)
- Provide the public GitHub or GitLab URL and the OSS license URL at the judged revision. Include all source, authorized assets, reproducible setup and clean local testing directions. Re-run the installation against that revision.
- The working repository stays private until the owner chooses the publication time. The existing Git history includes an author or committer email outside GitHub’s no-reply domain. Check the history as well as tracked files before changing visibility.
- Attach a **public YouTube** recording with English audio or subtitles. Show the real Web project functioning and keep it within three minutes. Supply the project description and maintain free test access through the end of judging. Hosting is encouraged and optional. [Submission requirements](https://firebasehybridaihackathon.devpost.com/rules)
- Supply a functioning demo or test build for judges, with the README's exact steps and supported Chrome requirements. A public video can demonstrate a real account-backed test without sharing a private debug token. Any optional hosted demo needs a tested origin and working App Check.
- Before publishing, inspect the release and recording for production keys, private tokens, personal data, raw evidence, unsupported claims and third-party rights. Confirm source and license URLs and the public video while signed out.
