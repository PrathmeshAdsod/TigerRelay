# Evaluation

On 27 November 2026 the deterministic evidence checks matched both expected fields for all 48 supplied synthetic cases. Thirty-seven cases lacked a matching approval. Only three contained a current matching read of the expected review-record condition. These are fixtures with known labels. The run measures conformance to the record rules on those fixtures.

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

## Semantic evaluation

| Runtime path | Cases evaluated | Semantic label, citation and latency results |
| --- | ---: | --- |
| Manual | 48 deterministic assessments | The rules abstain from classifying private prose on every case. |
| Firebase on-device | 0 of 48 | Blocked pending configured project and supported prepared Chrome device. |
| Firebase cloud, curated fields | 0 of 48 | Blocked pending configured Spark project, App Check, eligibility and explicit packet consent. |
| Combined local and cloud case review | 0 of 48 | Blocked on both runtime checks above. |

For the live qualification, keep the inputs fixed for each mode and score the saved output only after the request completes. Record the case, revision, permitted evidence IDs, SDK-reported source, elapsed time and any failure. Count attempted, failed, abstained and skipped cases before computing class precision and recall. Report median and p95 latency only when there are completed calls. Compare citations to available inputs and manually check that they support the explanation. Collect no private prompt bodies in telemetry.

The 12 paired examples use two notes per pair of cases across otherwise matching observations. Their value is showing whether an interpretation changes with context while approval remains anchored to records. Permitted cloud inputs omit the notes, so comparing the two modes measures evidence access as well as inference. Comparing model capabilities separately requires the same eligible input for both.

Operator time savings, real incident detection, performance across unseen distributions and model quality remain unmeasured. The counts above do not estimate those outcomes.
