# Evaluation

## Independent operator trial

Independent operator results are pending. The following trial uses public release evidence and the participant’s own authorized records. Keep participant names and private material outside the submission unless the participant chooses to share them.

Recruit two developers or small-team release owners. Ask each to decide which reader handles a business workflow, whether the public wrapper fix applies, and what remains unverified. Use two comparable project records, one with deployment evidence and one with only staging or inventory evidence. Before the trial, write down the expected scope and the source that supports each answer. Avoid using the case author's explanations as evidence.

Give one participant their usual tools first and TigerRelay second. Reverse the order for the other participant and swap which case goes to which tool so both tools see both evidence conditions. Start the clock when the participant sees the alert and stop when they record a decision. Give no hints. Capture each observation separately.

| Participant / method | Justified decision and scope | Premature closure? | Relevant source cited? | Time | Help needed? |
| --- | --- | --- | --- | --- | --- |
| Pending | | | | | |

Report incorrect closures first, then time for correctly scoped decisions. A faster incorrect answer counts as a failure. If TigerRelay causes an additional premature closure, or neither participant reaches a correct decision faster without coaching, this trial does not support the proposed benefit. Two participants can reveal a misunderstanding or a source of friction. Broader accuracy and time-saving claims require additional observations.

## Hosted PDF reader investigation

The two published React-PDF manifests are an inspectable example of the problem. Both name PDF.js 3.11.174, yet the maintainer changed a security-related default in React-PDF 7.7.3. Checking a dependency list alone leaves the deployed reader path unresolved. [Earlier manifest](https://raw.githubusercontent.com/wojtekmaj/react-pdf/v7.7.2/packages/react-pdf/package.json) · [Later manifest](https://raw.githubusercontent.com/wojtekmaj/react-pdf/v7.7.3/packages/react-pdf/package.json) · [Maintainer's release](https://github.com/wojtekmaj/react-pdf/releases/tag/v7.7.3)

On the hosted case, cloud Gemini compared the two curated summaries and returned a question about the deployed integration. Gemini Nano selected the original build observation identifying direct PDF.js. Its quoted evidence was visible to the reviewer. The cloud task is deliberately guided toward reader applicability. This run establishes that the two models can complete that handoff on a supported device. It does not measure how well they triage unrelated advisories. [Observed results](../STATUS.md)

## Audience-specific wording

The device comparison takes the entire local notice and one material at a time. The app displays a related notice passage when the material shares sufficient wording with one instruction. For an explicit English “from … to …” change, it also shows which value occurs in the material. These are literal source observations. A generated interpretation can disagree, for instance when a material quotes a previous value for historical context. The human reviews the applicable wording before closing the change.

The venue rehearsal checks three distinct outcomes. The invitation still sends attendees to the old hall, the volunteer sheet already directs them to the new room and the supplier instructions preserve unloading at the old hall. The cloud trial receives only the curated supplier sheet. The separate Grinnell replay tests whether the model can detect a changed picnic destination that never uses the ceremony’s primary venue terms. The historical material is paraphrased and linked to its publications. [College notice](https://www.grinnell.edu/news/commencement-ceremony-monday-may-19-moved-indoors)

On 27 November 2026 the deterministic evidence checks matched both expected fields for all 48 supplied synthetic cases. Thirty-seven cases lacked a matching approval. Only three contained a current matching read of the expected review-record condition. These are fixtures with known labels. The run measures conformance to the record rules on those fixtures.

A separate live Chrome check used an original question about dinner menus. The tester supplied a print order specifying matte and a proof specifying glossy. The on-device model reported the conflicting finishes and linked the two source passages. This single synthetic trial exercised an open-ended comparison with no amounts, dates or times.

## Reproduce the run

From the repository root, use Node 24.13.0 or the pinned project runtime.

```sh
node tests/benchmark.ts
```

The runner computes results from the inputs in `src/data/cases.json`, then reads `tests/data/expected.json` and joins on unique case IDs. It rejects missing labels, duplicate IDs and any disagreement. The browser assessment function takes observed, approval and verification records plus source status. It reads neither the answer key nor the private note.

## Measured evidence states

| Fixture family | Cases | Approval correct | Read correct | No matching approval | Unverified read | Expected condition observed | Mismatch | Source unavailable |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Paired context | 24 | 24 | 24 | 20 | 24 | 0 | 0 | 0 |
| Context completeness | 12 | 12 | 12 | 9 | 12 | 0 | 0 | 0 |
| Verification evidence | 12 | 12 | 12 | 8 | 3 | 3 | 3 | 3 |
| **Total** | **48** | **48** | **48** | **37** | **39** | **3** | **3** | **3** |

The test observed zero false matching approvals and zero false verified conditions against the answer key. It also passed 12 independently authored controls. These include an unrelated entity, a record reused as its own independent check, a missing read value, a stale source and an unexpected verification condition. The command exited with code 0.

A fixture's recorded read describes its synthetic snapshot. An operator who records a new decision still needs a new check. For example, TR-043 retains a matching approval record while verification is unavailable. In TR-038 the review record had the expected value even though no matching approval was supplied.

## Everyday source comparison

The creative, household and customer-service examples each used the same code path to compare two sources, request clarification and receive a follow-up. On the creative example the published device route reported conflicting prices, cited both source IDs and identified ₹999 and ₹1,499 correctly. The cloud saw the question and fixed flyer excerpt, cited only ST-OFFER-S2 and returned insufficient. The local file regression generated a fresh quote PDF and receipt PNG and exercised the real readers on different values. These checks establish the demonstrated behavior on their inputs. They do not measure business demand or population-level accuracy.

## AWS access case on the public release

On the same synthetic AR-1842 revision, prepared desktop Chrome classified the production grant as unexpected and linked the activity record and private maintenance note. A real cloud interpretation received only the synthetic event, classified intent as insufficient and cited that event. The cloud request excluded the ticket and maintenance note. The comparison of role, account, policy and time is deterministic and runs before either model.

Two earlier device readings identified specific failures. One transferred a staging plan to the production grant. A second mentioned the operator but cited only the event. The final question names the actual target, and the device route accepts a definite intent finding only with an eligible contextual citation; it may ask the device once to reconsider and otherwise leaves the decision with the reviewer. The final model mentioned the staging ticket in prose but its clickable citations covered only the audit event and operator note. This single development case does not establish held-out accuracy or time saved.

## Semantic evaluation

| Runtime path | Cases evaluated | Semantic label, citation and latency results |
| --- | ---: | --- |
| Manual | 48 deterministic assessments | The rules abstain from classifying private prose on every case. |
| Firebase on-device | 2 distinct cases | On prepared desktop Chrome the SDK reported `on_device`. TR-001 produced “planned” and TR-002 “not expected.” Both referenced the operator note. An early answer also inferred scheduling from the observation, which prompted a revision to the instructions. |
| Firebase cloud, curated fields | 1 distinct case | TR-001 produced “insufficient” using only E01 in the first live walkthrough. A subsequent signed-out run compared the entire attested request body with the approved preview and confirmed the cited evidence ID. |
| Combined local and cloud case review | 1 distinct case | For TR-001 the same evidence revision retained two separately sourced analyses. The independent review outcome remained unchecked after generation. |

For the live qualification, keep the inputs fixed for each mode and score the saved output only after the request completes. Record the case, revision, permitted evidence IDs, SDK-reported source, elapsed time and any failure. Count attempted, failed, abstained and skipped cases before computing class precision and recall. Report median and p95 latency only when there are completed calls. Compare citations to available inputs and manually check that they support the explanation. Collect no private prompt bodies in telemetry.

The 12 paired examples use two notes per pair of cases across otherwise matching observations. Their value is showing whether an interpretation changes with context while approval remains anchored to records. Permitted cloud inputs omit the notes, so comparing the two modes measures evidence access as well as inference. Comparing model capabilities separately requires the same eligible input for both.

With the revised prompt, the final TR-001 device result cited E02 and attributed planning to the operator note. Its cloud counterpart cited E01 and left intent and approval open. The TR-002 device result cited E01 and E02 and attributed the unexpected change to the operator’s statement. One generated follow-up question presumed the change was unauthorized. The evidence establishes only that this operator did not request it. The system kept the human decision and register outcome separate. During prompt iteration one response was rejected by the output validator. These observations are why the demo keeps citations and uncertainty visible.

These live checks establish case-level behavior. Aggregate model quality across the catalog, user time savings and performance on real incidents remain unmeasured.
