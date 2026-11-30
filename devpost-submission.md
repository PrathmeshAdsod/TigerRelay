# TigerRelay

[Devpost entry](https://devpost.com/software/tigerrelay) · [Public film](https://www.youtube.com/watch?v=lUPCB8xmF8k) · [Live app](https://tigerrelay.web.app/)

Investigate security alerts and verify what changed, with sensitive evidence kept on your device.

A vendor warns that your PDF reader is vulnerable. The release ticket says the fix shipped. Someone still has to answer the question the customer cares about. **Which version is the upload page actually running?**

I built TigerRelay for the people who have to answer when there’s no security team. A solo developer gets the dependency alert. An agency maintainer has to explain the risk to a client. A small-business operations lead needs to know whether an access change matched what they approved. TigerRelay gives them a read-only case where they can trace the evidence, record a decision and check the outcome.

## One real investigation

Two React-PDF releases declared the same PDF.js dependency. One changed how the wrapper handled a security issue. TigerRelay uses the real advisory to investigate the reader in its own live app. With a package list alone, the case stays **Unknown**. After the reviewer identifies the deployed reader, TigerRelay reads the current files again, matches them to the release record and checks the version against the advisory. The result covers the build the site serves. A change in the evidence reopens review.

## What each model does

Through Firebase AI Logic, **cloud Gemini** compares two public maintainer summaries after the reviewer approves the exact request. In a hosted run it asked whether TigerRelay loaded PDF.js directly or through React-PDF. **Gemini Nano** took that question into the local case and found the original record showing a direct import. The case quotes the evidence and reports where each model actually ran. Private notes and local build details stay on-device. Firebase App Check protects cloud requests. Fresh source checks determine the verification result.

## Try it without an account

Open [TigerRelay in desktop Chrome](https://tigerrelay.web.app/).

- **Run the live check.** Choose **Check PDF reader**, then **Identify deployed reader**. Record a review and select **Verify against fresh sources**. Open **Review with hybrid AI** to inspect the public request and try the two-model workflow on a compatible Chrome device.
- **Investigate your own evidence.** Choose **Start with my evidence** and bring an approval note, text PDF or screenshot. Compare the exact passages, record a decision or request missing evidence, and reopen the case from Security Watch. Your files are read locally and the case stays in your browser profile.

The hosted app checks sources on demand. An optional local service monitors its configured sources while Chrome is closed. My next step is to put unfamiliar advisories in front of independent maintainers and measure how often they can reach a decision backed by enough evidence.
