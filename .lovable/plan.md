# Phase 2 (minimal) — PV data capture

## Reused as-is (checked in current code and database)
- Concomitant medications already exist (shared drug table, "concomitant" role) with dose, route, frequency, indication, start/stop dates, kept separate from suspected drugs.
- Case outcome field, free-text management/history/notes, the yes/no "Serious" tick box, audit history triggers, access rules and the single case-save routine.
- Phase 1 assessment logic is untouched.

## 1. Follow-up / outcome
- New dated follow-up entries per case. Fields only: date, status (Improved, Recovered, Worsened, Ongoing, Unknown), treatment change (short text, optional), note (optional).
- Earlier entries are never overwritten: entries can be added, not edited; admins may delete a mistaken entry (audited).
- Shown as a simple list on the case page with an "Add follow-up" form. The case's main outcome field stays manual.

## 2. Concomitant medication details
- Add one optional field: brand name (only if recorded). Everything else reuses existing fields.
- Case page shows suspected and concomitant drugs in clearly separate sections. No interaction wording.

## 3. Seriousness criteria (separate from Hartwig severity)
- Small panel on the case page: six tickable criteria (multiple allowed) — death; life-threatening; initial/prolonged hospitalisation; persistent/significant disability; congenital anomaly/birth defect; other medically important event — or "Reviewed: not serious".
- Plus evidence note, reviewer (signed-in user, automatic) and review date.
- States: Not assessed / Serious / Not serious. Never inferred from severity, outcome or text.
- Existing "Serious" tick box becomes derived on save (ticked when any criterion is chosen); old records keep their value, labelled "needs criteria review".

## Laboratory investigations
- Left out. The existing free-text "lab findings" box stays. Add structured labs only if your approved data collection form includes them.

## Validation
- Dates not in the future and not before the reaction onset date (if recorded).
- Seriousness counts as reviewed only with a criterion or "Not serious" plus review date.
- Free text reuses the existing identifier check and length limits.

## Demo mode
- Same three features on demo cases; a few clearly fictional DEMO follow-ups and seriousness reviews added to the resettable demo set.

## Tests
- Unit: seriousness states (no inference from severity; legacy flag), follow-up date rules and ordering, save/load round-trip for brand name, seriousness and follow-ups; existing tests stay green.
- Manual (desktop + phone, demo and signed-in): add concomitant with brand → save → refresh; tick two criteria with note → refresh, Hartwig unchanged; add two follow-ups → refresh, both kept; check audit history; unapproved account sees nothing.

## Needs guide / protocol approval
1. Are structured lab results part of the approved form? (decides whether to add them later)
2. May brand names be recorded?
3. Who may complete seriousness review — any approved user or a named reviewer role?
4. Are follow-up deletions allowed (admin only) or never?
5. Legacy "Serious" ticks: re-review all, or keep with a flag?
6. Exact follow-up status list matches the form (Improved, Recovered, Worsened, Ongoing, Unknown)?

## Technical details
- One additive migration (no drops):
  - `case_drugs.brand_name text not null default ''`.
  - `case_seriousness` (case_id unique FK, criteria text[] checked against the six values, not_serious bool, evidence text, reviewed_by default auth.uid(), review_date date, timestamps).
  - `case_followups` (id, case_id FK, followup_date, status check, treatment_change, note, recorded_by default auth.uid(), created_at); no update policy; delete admin-only.
  - GRANTs, RLS (restrictive approved-only + can_read_case/can_edit_case), touch and write_audit triggers on both tables.
  - `save_adr_case` replaced backward-compatibly to handle brand_name and seriousness; follow-ups inserted separately so a case save can never overwrite them.
- Files: `types.ts`, `store.ts`, `demo.ts`, `export.ts`, `CaseForm.tsx` (brand field), new `src/lib/adr/seriousness.ts` (pure), new `SeriousnessPanel.tsx` and `FollowUps.tsx`, `cases.$id.tsx`, new `src/test/pv-capture.test.ts`, `AGENTS.md`, `roadmap.md`.
- No new dashboards, AI, alerts, catalogs or interaction checks.
