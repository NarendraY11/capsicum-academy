# Optional learning routes: source contract and preservation audit

Production baseline: Capsicum Academy UX-C5, commit `8f70ab696fbd171c78b677eacf40dc38b2409e70`. The historical 598-entry metadata lists its own source revision `3340c75f498ce5ea60452a9bf662ac1ddef314d1`. These identifiers have different meanings.

The separate `curriculum-overlay.json` version 1 offers seven optional views of existing learning, not a new catalogue, a grade or a farmer certification. All 29 suggestions reference canonical University reader IDs; use the Existing Academy router (entry `AUX01`) to open them. The first three beginner suggestions are protected cultivation → units → plant anatomy. Plant processes are an explicitly optional extension. The nine guidance links are a subset of the existing recommended edges. They advise and link only; no route, assignment, activity, chapter, setting or record may be blocked, created, rewritten or inferred from the overlay. Independent and crop-stage views are pick-any lists, not schedules.

## Verify the exact generated package

Build and package in a clean release checkout, then run:

~~~sh
node launch/test-curriculum-overlay.cjs release-online/public
node launch/audit-curriculum.cjs release-online/public > curriculum-inventory.json
~~~

The Node scripts inspect only public definitions, use the real content-target resolver and invoke no application startup, user-state environment or writer. Validate the paired English/Hindi presentation and safety notices separately in browser tests. The generated JSON is an audit artifact, not shipped learner data.

- 598 existing topics: 147 native reader routes, 343 exact page sections, 12 exact mission sections, 20 parent-module shortcuts, 12 parent-mission shortcuts, 40 subject-collection links and 24 broad-view links. Of the 40 collection links, 12 tutorials use the existing in-app selector (no dedicated share URL).
- 64 chapters use the 188 existing graded items (68 bilingual and 120 English only). The 83 native supplements use parent readers but no independent learning-record IDs. Legacy reader namespaces are not University IDs. Guest notes and practice remain session-only.
- 662 source locators and 494 distinct literal URLs were structurally extracted, with 402 indexed rows linked to locators. This is not claim verification, translation equivalence, current label/regulatory status, or a licence review. Hindi titles are available in 495 merged search rows, versus 85 entries in the stored catalogue.
- Existing 1,260 suggested relations have no cycles or dangling endpoints; 13 point from a higher stage to a lower stage. They cannot safely serve as mandatory unlock conditions. The prior 55-step grower and 30-step science guided spines remain.
- Fruit quality already mounts in the University original classroom through the validation renderer. R1 exposed it through More learning resources → Original classroom and advanced modules. The follow-up adds one named bilingual reference action to the original panel, not catalogue rows or deep links. The 15 study notes, 10 labs, 4 figures and 10 calculator functions remain unchanged and outside the 598-topic catalogue. The reading is a research candidate with scientific and operational HOLD, not a new graded course or authorization to act.
- Neither the inventory nor the overlay authorizes decisions about pesticide/PGR use, crop diagnosis, compatibility, biological releases, input schedules, infrastructure, food safety or eligibility. The original scientific HOLD and account/guest protections remain authoritative.
