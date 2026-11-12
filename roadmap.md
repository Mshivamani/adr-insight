# ADR Insight — roadmap

## Phase 2 — minimal PV capture (done)
- [x] Dated append-only follow-up entries
- [x] Concomitant medicines separated, optional brand name
- [x] Seriousness review panel separate from Hartwig severity

## Done
- Phase 1 assessment reliability safeguards
- Dashboard, case list, register/edit, case detail, assessment worksheets, reports, privacy page
- Naranjo, WHO-UMC, Hartwig–Siegel, Schumock–Thornton scoring (pure functions + tests)
- Search, filters, CSV / Excel / PDF export
- Demo dataset (fictional, resettable) and separate local workspace
- Mobile-first layout verified at 393 px; desktop verified at 1280 px
- Typecheck clean, tests green, no console errors on any page

## Open
- Signed-in save/refresh of Phase 2 panels — not tested: no test session matches the user's account
- Guide decisions: structured labs in form?, brand names allowed?, who may review seriousness?, follow-up deletion rule, legacy serious flags, follow-up status list
- Real accounts + shared, secured storage — waiting on the user's go-ahead to turn on Lovable Cloud
- Confirm Schumock–Thornton item wording against the approved study protocol — waiting on the protocol
