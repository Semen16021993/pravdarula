# Production release

# Mobile spacing and typography
- [x] Keep short Russian prepositions with the following word across mobile screens; leave input values and downloaded documents unchanged.
- [x] Redistribute the last introduction screen, make Next actions full-width, tighten consent lines and payment summary. Browser checks at 320/390px and 927px: last introduction fits 664/724px heights, no horizontal overflow or runtime errors, legal links open without checking consent. All 44 tests passed; production unchanged.

# Required questionnaire fields
- [x] Require the four personal fields shown by the owner, highlight incomplete input and block Next/progress navigation.
- [x] Prefill the real login email once without replacing client edits; keep Preview blank. All 44 tests passed; local browser checks at 927px/390px confirmed blocked invalid input, successful progression, editable email and deletion surviving reload using intercepted API responses. No deployment or production writes; live session flow remains for post-release verification.

- [ ] Publish the current build to pravdarula.ru: frontend-only release (complex price line now reads "от 7 990 ₽ за комплекс"). 32 frontend and 78 release tests pass; the planner reports frontend=true, backend/gateway/migrations=false, no unreviewed paths. Awaiting the owner's Mac run of `cd ~/Desktop/pravdarula && git pull --ff-only origin main && ./deploy-yandex.sh`.

# Header logo
- [x] Replace text branding with the uploaded transparent logo in login, introduction and constructor; phone/desktop constructor and introduction verified, mobile next action visible; no deployment.

# Empty questionnaire
- [x] Remove Preview form prefilling and ignore the old demo cache; keep client values and all field hints. Five regression tests and browser empty-form/reload checks passed; no production writes or deployment.

# Live Yandex Pay
- [x] Prepare and test an explicit sandbox-to-live release transition with pinned Lockbox binding and existing rollback; 95 local release/schema tests passed, no cloud writes.
- [x] Activated on Yandex: release dd0431e87af4bf98878229749407f8430431aba0 verified with live payment mode and the pinned Lockbox binding; recovery snapshots stored. A real paid purchase still needs the owner's own verification.

# Instruction and brochure downloads
- [x] Show original first-page covers beside every supplementary download, including the preparation instruction and DOCX template; six images verified on desktop/mobile, download regression tests passed, no deployment.
- [x] Link the instruction button to the original preparation PDF and move the other five materials below its panel in both paid views; browser downloads of all six originals and desktop/mobile layout verified without live payments or deployment.

# Uploaded document delivery
- [x] Integrate 11 owner HTML templates and PDF references with questionnaire mapping, handwriting blanks and DOCX/PDF exports.
- [x] Deliver all 6 original supplementary files for turnkey purchases, relevant files for individual kits, and include them in ZIP.
- [x] Protect original files behind existing Yandex cabinet authentication and paid-order checks.
- [x] Verify document generation for full/partial/empty forms and cabinet downloads; run regression tests.

# Release path blocker
- [x] Reproduced the 38553f5 log: 7 quoted Cyrillic documentation paths plus 16 individually inspected files. Fixed only NUL-delimited Git path reading, retained fail-closed classification and exact review checks; prepared external commit/hash-bound review delivery after the fix commit. No deployment or cloud changes.

# Responsive screens
- [x] Correct mobile density and header legal reference; all three introduction screens fit simulated iPhone 13 content heights 664/680/724px without scrolling, with 16px body text and immediately visible actions. Repeated 378 workflow checks and DOCX/PDF/ZIP downloads passed; real-device Safari remains unverified, production unchanged.
- [x] Adapt login, introduction, constructor, cart, payment result and cabinet for phones, tablets and desktop widths.
- [x] Verify all stages and both purchase modes: 378 browser checks at widths 320–2560px without overflow or runtime errors; DOCX/PDF/ZIP downloads passed. Both login screens additionally checked with intercepted local responses at seven sizes. All 13 existing frontend tests passed; no production deployment or live auth/payment checks.

# Unified Yandex release
- [x] Harden full Function configuration/secret preservation and pinned API activation.
- [x] Add fail-closed pending release handling and locally rehearsed static/Function/Gateway/manifest recovery, including six release-failure stages.
- [x] Verify known/accepted YDB table types/keys/indexes; require separate exact-plan approval and postconditions; block unsafe destructive/multi-statement DDL and automated code recovery after uncertain database changes.
- [x] Block unknown dependencies/unsupported server routes; run regression tests and prepare the second audit/full diff.
- [x] Isolate Preview at compile time and remove demo prefilling from real forms.
- [x] Add dependency-aware release planner, artifact verification and universal deployment with confirmation and recovery manifests.
- [x] Add ordered YDB migration tooling with checksums, locking and baseline approval; no live schema changes.
- [x] Test Preview/production-disabled behavior, release planning, configuration preservation, full mocked release/recovery and migration/schema rules: 13 frontend tests and 64 Node tests passed; no real cloud writes.
- [x] Replace frontend-only documentation and record architecture rules.
- [ ] Read-only live Function/Lockbox/Gateway/IAM/schema inspection, Mac CLI and full artifact validation, isolated UI/API/session/Sandbox compatibility reports, then first release/tag approval: blocked on Yandex/Mac access and separate agreement. No deployment or real migrations in this task.