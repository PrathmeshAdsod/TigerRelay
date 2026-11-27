# TigerRelay submission draft

**Target:** #BuildHybridAI 2026, Web / Chrome. Submit by **1 December 2026 at 03:30 IST** (30 November at 14:00 PST / 22:00 UTC). Judging runs 10–16 December Pacific time. The rules first check eligibility and viability, then score each of four equally weighted criteria from 1 to 5. Ties use the criteria in listed order. Finish the recording and publish the exact judged revision before the deadline. [Official rules, sections 4, 6–8](https://firebasehybridaihackathon.devpost.com/rules)

## Description for Devpost

An access review record changes. The on-call developer remembers scheduling maintenance. Is there an approval for this exact change? That question can get lost between an alert, a chat message and a closed ticket.

TigerRelay gives a small engineering team one place to follow the evidence. Open a synthetic case, read the observation beside its private context, inspect the evidence behind an interpretation, and record the human decision with a rationale. The review has its own history. A separate read can establish whether the synthetic review record actually matches the decision. An unavailable source leaves an open question for the next operator.

Firebase AI Logic gives the two analyses different inputs. The local path can interpret private context on supported desktop Chrome. For a second opinion, the operator previews a request built from approved fields of a bundled synthetic case. Only that consented request is eligible for cloud inference. Each result can be checked against the source IDs it cites. A teammate can still review the evidence manually when a model is unavailable.

In the live TR-001 walkthrough, desktop Chrome reported `on_device` and classified the operator’s note as planned. The cloud result reported `in_cloud` and found insufficient evidence in the selected observation alone. Open [the production demo](https://tigerrelay.web.app/) to rehearse the recording. Use the actual response visible in the final cut. [Release evidence](../STATUS.md)

## What to show each judge

| Criterion | Demonstration | Evidence to keep alongside it |
| --- | --- | --- |
| Technological implementation | Run one local and one approved cloud interpretation on the same case. Inspect the exact inputs, returned source and evidence references. Then verify the reviewed condition with a separate source read. | Two genuine runtime responses, App Check confirmation, case revision, and tests for stale consent and missing evidence. |
| Design | Open a case directly from the landing page or Watch, select a private note on the timeline, follow a citation back to its excerpt and finish the review. | Captures of the actual UI at desktop and mobile widths plus a keyboard walkthrough. |
| Potential impact | Give the on-call developer a concrete decision: accept maintenance as a plausible explanation while requesting the missing approval. Show what the next shift can inspect. | The recorded decision and surviving open question. Describe a time saving only after observing people perform the task. |
| Quality of the idea | Show two observations with the same recorded change and different private notes. The cloud view omits those notes by design. Let the audience see why both models may have good reasons for different conclusions. | The matched synthetic pair, two local interpretations, exact cloud view and independent state check. |

The Web category targets Chrome with Gemini Nano 4 through Firebase AI Logic. The overview welcomes an exceptional single-platform entry. Responsive Web behavior belongs to this one Web entry. [Competition overview](https://firebasehybridaihackathon.devpost.com/)

Use **TR-001, Administrative change**, and **TR-002, Unexpected access review**, for the comparison. Both contain the same access-review update at the same source time. The first operator says they scheduled maintenance. The second says they did not request the change. Neither fixture has a matching approval record. **TR-043, Unavailable review source**, gives the contrasting ending: it contains an approval, while its verification source is unavailable. These are seeded synthetic cases. [Measured fixture results](evaluation.md)

## Three-minute recording

Target **2 minutes 45 seconds**. Use a clean profile, synthetic records and readable browser zoom. Record the genuine model responses before cutting the final video. If a model run fails, retain it as a diagnostic recording and return to the live qualification steps before making the competition cut.

| Time | Show | Narration |
| --- | --- | --- |
| 0:00–0:15 | Start inside the administrative change case. Select the observation, then its private note. | “An access review record changed. Someone says they scheduled maintenance. If you’re on call, what would you need before closing this?” |
| 0:15–0:35 | Open the Watch entry and follow its timeline into the original source excerpt. Keep the case ID visible. | “TigerRelay keeps the original observation and the operator’s context together. We can tell who recorded what, and we can see where evidence is missing.” |
| 0:35–1:05 | Trigger the real local analysis on prepared Chrome. Select an evidence citation. Briefly compare the paired note if the recorded result supports it. | “This note stays on the device. Here is the source reported by the SDK, and here’s the record the finding cites.” Read the actual finding and identify the uncertainty in it. |
| 1:05–1:35 | Open the relay preview, show the outgoing content, consent, and reveal the actual cloud result. | “For this synthetic case I can ask for a second reading. This is the entire prompt I’m approving. The maintenance note stays here.” Name the cloud result and its source as displayed. |
| 1:35–2:10 | Record a scoped decision and rationale, then show the pending verification state. Update the harmless sample record and trigger the separate read. | “I’m recording my decision against this evidence revision. The review is saved. Now I’ll check what the sample source actually contains.” Read the specific condition the check established. |
| 2:10–2:30 | Open a case with missing approval or an unavailable source. If tested on the recording device, show a refresh of the prepared offline workspace. | “When a source is missing, the next shift sees the question that still needs an answer.” Say exactly which capability worked offline in this take. |
| 2:30–2:45 | End on the case history and the public release repository with the tested installation instructions. | “A developer picking this up tomorrow can see the event, the evidence, the decision and how it was checked. You can reproduce this case from the release.” |

## Owner’s release fields

- Verify entrant/team/organization, country, eligibility, actual start date and whether this was a new or substantially updated project. Disclose pre-existing work and summarize what was built during the contest. Only the entrant can complete their personal attestations. [Official rules](https://firebasehybridaihackathon.devpost.com/rules)
- Provide the public GitHub or GitLab URL and the OSS license URL at the judged revision. Include all source, authorized assets, reproducible setup and clean local testing directions. Re-run the installation against that revision.
- Attach a **public YouTube** recording with English audio or subtitles. Show the real Web project functioning and keep it within three minutes. Supply the project description and maintain free test access through the end of judging. Hosting is encouraged and optional. [Submission requirements](https://firebasehybridaihackathon.devpost.com/rules)
- Supply a functioning demo or test build for judges, with the README's exact steps and supported Chrome requirements. A public video can demonstrate a real account-backed test without sharing a private debug token. Any optional hosted demo needs a tested origin and working App Check.
- Before publishing, inspect the release and recording for production keys, private tokens, personal data, raw evidence, unsupported claims and third-party rights. Confirm source and license URLs and the public video while signed out.
