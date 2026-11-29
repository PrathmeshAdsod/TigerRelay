# TigerRelay

[Devpost entry](https://devpost.com/software/tigerrelay) · [Public film](https://www.youtube.com/watch?v=lUPCB8xmF8k) · [Live app](https://tigerrelay.web.app/)

A security investigation desk for small teams. Compare public advisories, keep private context on-device, and check what actually shipped.

## Inspiration

A client forwards a warning about the PDF reader in their hiring portal. Candidates are uploading résumés right now. The client has one question: *does this affect the page they’re using?*

The maintainer can find a package version. The owner knows which portal people use. A release ticket says someone shipped an update. It’s surprisingly easy for everyone to agree before anyone has checked the running page. That gap is why I built TigerRelay.

## Who I built it for

My first user is the developer at a small agency who inherits a live application and has to give the client an answer. A technical founder often plays both roles. At a small business with an outside contractor, the operations lead knows the business context and the contractor can gather the technical evidence. The case gives both people something specific to discuss: which release was checked, what the records say, and what still needs a decision.

## What the project does

TigerRelay is a read-only security investigation workspace for teams without a dedicated security analyst. Start at **Security watch → Check PDF reader**. The case follows a real historical advisory through TigerRelay’s own running release. React-PDF 7.7.2 and 7.7.3 declared the same underlying PDF.js version. The maintainer changed a security setting in the later wrapper. Looking up the dependency alone leaves an important question open.

In Chrome, I can inspect the two published manifests, add private context and review the exact public information eligible to leave my device. The case retains source records and human decisions. If I try to verify the release from its inventory alone, the result is **Unknown**. Once I identify the reader, review the new evidence and run a fresh check, I can see exactly which release the result covers.

## How I used Firebase AI Logic

Cloud Gemini compares two curated public maintainer summaries after explicit consent. In a hosted run it asked whether this application loaded PDF.js directly or through React-PDF. Gemini Nano in a supported Chrome profile received that question and eligible local case records. It selected the original observation identifying a direct PDF.js 6.5.438 import. The UI quoted the record and reported the SDK’s actual inference source for each result. Private notes, local paths, the build inventory and hashes are excluded from this cloud request.

Neither model can close the case. React and TypeScript power the console. A Vite build step identifies the actual PDF import and records digests of the final assets. Verification re-reads the served page, manifest and both JavaScript files. Firebase Hosting serves the public app, and App Check protects cloud inference. The installed Node collector can also check supported sources every 15 minutes and persist observations in SQLite while Chrome is closed. Portable cases live in the browser. A separate tool can compare an authorized AWS audit export with an approval ticket.

## The hardest part

During development, the device model once read a version outside the affected range and still suggested possible exposure. That changed the design. The model can select a relevant record. The interface shows its original wording. Version comparison and file verification use explicit rules. A missing source leaves the decision open. Even a successful digest check has a boundary: it compares the assets served by this origin with its own release record.

## What worked and what’s next

In a signed-out production test, inventory alone returned **Unknown**. The reviewer identified the deployed reader, checked fresh sources and obtained **Verified**. The result survived a reload. A controlled test changed the expected digest and the case reopened.

Next I want two independent maintainers to try unfamiliar advisories using their normal tools and TigerRelay. The first thing I’ll count is how often someone closes a case without enough evidence. Then I’ll look at the time taken to reach a defensible answer. That would tell me more than another dashboard.

**Try it:** Open [TigerRelay](https://tigerrelay.web.app/) in Chrome and choose **Check PDF reader**. No credentials are needed. On-device analysis needs a compatible, prepared Chrome profile. The manual verification path is available independently.
