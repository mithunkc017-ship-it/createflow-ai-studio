# CreateFlow write-up
**User problem.** Making an image or video usually means choosing models and writing precise prompts. CreateFlow lets people describe the idea, answer questions, and refine in one chat.

**V1.** Agent chat, clarifications and approvals, image and video requests, reference upload, follow-up editing, download, local history, settings.
**V2.** Login and spending limits, cloud sync, streaming updates, model selection, saved skills.

**Design decisions.** The fal Agent decides how to fulfil a request; the app only states the chosen mode. Costs are approved by the user. Failures show a reason and a retry that reuses the same idempotency key.

**Trade-offs.** Polling instead of streaming is simpler but less immediate. localStorage needs no database but stays in one browser, and fal media links can expire. One local user, so no authentication. The SDK is alpha, so its version is pinned.

**Learning.** (Fill in after live testing, in your own words.)
