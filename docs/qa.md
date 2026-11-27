# Interaction and accessibility QA

Local production build, 27 November 2026. The recording target is the web application in desktop Chrome. The change-room capture uses the configured build. The earlier workflow captures use the credential-free configuration. Desktop Chrome completed the two-profile owner handoff and the 320-pixel overflow and selected axe checks on the change room. [Change room](screenshots/change-room.png) The [delivery desk capture](screenshots/handoff-desk.png) shows a monitored exception. The desk at 320 pixels and the held state passed the selected accessibility checks.

| Step | Observed behavior | Capture |
| --- | --- | --- |
| 1. Open the workspace | A fresh workspace leads to change rooms, the venue exercise and the file handoff desk. Private evidence intake and three source-comparison examples are also available. Technical investigations are available separately. The supporting deployment case is also available. **Capture live response** reads the production endpoint. | [Desktop overview](screenshots/landing.png) · [Mobile overview](screenshots/overview-mobile.png) |
| 2. Inspect the evidence | The horizontal sequence becomes a vertical list on small screens. Arrow keys change the selected source record. Finding citations take the reader to the original excerpt. The private note has no invented source timestamp. | [Production case](screenshots/release-case.png) · [Practice investigation](screenshots/investigation.png) |
| 3. Review the relay | Checkboxes limit the catalog records. The human-readable field summary accompanies the full outgoing JSON. Unconfigured cloud and device actions show their availability. Escape closes the native dialog. | [Relay inspection](screenshots/relay.png) |
| 4. Continue from another session | A response accepted from a second browser profile becomes a private case record. The evidence revision advances. After going offline, the prepared shell reloads and a local annotation persists. | [Mobile case after handoff](screenshots/mobile.png) |

## Issues found and corrected

- Undated evidence could sort before known timestamps because of locale punctuation ordering. Explicit timestamp ordering and a stable record-ID tie break keep undated context grouped after dated records.
- The initial full request preview scrolled without an accessible focus target. The JSON region now accepts keyboard focus. The drawer also shows the included fields without requiring the operator to read transport JSON.
- Long generated record IDs squeezed the case timeline into broken words on mobile. Revision-scoped annotation IDs, a bounded metadata column and a separate full-ID detail view keep labels readable.
- The mobile menu takes keyboard focus, keeps navigation inside the open menu and supports Escape. On desktop the left rail stays visible as the content scrolls.

## Everyday source comparison

Fresh Chrome tests exercised the price, pickup and refund examples through review and follow-up. The suite created independent PDF and PNG inputs, extracted both locally, compared amounts and pinned two exact phrases. After disconnecting, Chrome reopened the saved case, ran the prepared English OCR reader again and accepted an edited excerpt. The source board passed the selected axe checks and the 320-pixel overflow check. The credential-free run observed zero off-origin requests. [Private source comparison](screenshots/source-review.png)

## AWS access investigation

The [AWS case](screenshots/access-review.png) passed a signed-out Chrome rehearsal covering the staging mismatch, cloud-visible evidence, cited request and late ticket. A separate browser workflow imported a CloudTrail-format file with no ticket and then added a matching approval. The case survived reload, real records had no cloud action and the browser made zero off-origin requests in the credential-free suite. The access case also passed the selected axe checks and the 320-pixel overflow check.

## Measurements and limits

Headless Google Chrome **158.0.8127.37** exercised the landing page and five workspace views at **1440, 1024, 390 and 320 CSS pixels**. The 28 route/width checks, including separate production and practice investigations, found no page-level horizontal overflow. The browser suite also covered empty search, private import, two-session packet exchange, SQLite collection, independent read outcomes, retention controls and prepared offline editing.

axe-core **4.11.1** reported zero violations for the WCAG 2 A/AA and 2.1 A/AA tags in the tested landing, desktop case, relay, Watch and mobile case states. No off-origin page request or uncaught page exception was observed in the credential-free workflow. Automated accessibility checks and desktop responsive testing leave screen-reader usability and native-device behavior unmeasured.

Run `npm run build` followed by `npm run test:browser`. Screenshot capture is opt-in through `TIGERRELAY_CAPTURE=1`.
