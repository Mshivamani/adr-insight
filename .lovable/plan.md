# Phase 2 — Clinical data management (plan only)

## What exists today (checked)
- Cases, suspected and concomitant drugs (one shared drug table with a suspect/concomitant role), assessments, audit history, approval gate and institution-scoped access rules.
- Concomitant medications already save with dose, route, frequency, indication, start/stop dates. Missing: brand name.
- Lab findings, history and management are single free-text boxes. Seriousness is a single yes/no tick box.
- All saves go through one atomic case-save routine; audit triggers already record every insert/edit/delete on the case, drug and assessment tables.
- Demo mode stores cases in the browser only; Phase 1 completion rules gate assessment counts.

## Delivery order (each step shippable and testable on its own)
1. **2A Concomitant medications** — smallest change: add optional brand name, label "Generic name" clearly, show suspected vs concomitant in separate sections on case detail and exports. No interaction wording anywhere.
2. **2B Seriousness classification** — a separate panel on case detail, beside (not inside) Hartwig severity.
3. **2C Laboratory investigations** — dated, multi-row lab table per case.
4. **2D Follow-up tracker** — append-only dated follow-up timeline.

## Feature details
**Seriousness (2B)**
- Six tickable criteria (multiple allowed): death, life-threatening, initial/prolonged hospitalisation, persistent/significant disability, congenital anomaly/birth defect, other medically important event.
- Plus evidence/notes, reviewer (signed-in user, recorded automatically), review date, and an explicit "Reviewed — not serious" option.
- States: Not assessed / Serious (criteria listed) / Not serious (reviewed). Never inferred from Hartwig, outcome or text.
- Existing yes/no tick box is kept for old records and shown as "Legacy flag — needs review" until a reviewer completes the panel. Dashboard "serious" counts will use only reviewed classifications (legacy shown separately).

**Lab investigations (2C)**
- Per row: panel (CBC, LFT, RFT, Electrolytes, Other), test name, value, unit, reference range as written in the source, date/time, status (Performed / Not performed / Not available), remarks.
- Value/unit/range required only when Performed; otherwise blank. No built-in reference ranges, no high/low flags, no interpretation.
- Old free-text "lab findings" box stays visible as "Earlier notes" (not converted automatically).

**Follow-up tracker (2D)**
- Per entry: follow-up date, status (Improved, Recovered, Worsened, Ongoing, Unknown), treatment changes, notes, recorded by/at.
- Entries are never overwritten: a correction adds a new entry marked "corrects entry of <date>"; deletion is admin-only and audited. Shown newest-first as a timeline. Case outcome field is left unchanged (no auto-update).

## Validation rules
- Dates: not in the future; follow-up and lab dates not before report date minus a sensible window? — **decision for guide** (see below); stop date not before start date.
- Free-text boxes reuse the existing identifier check (long numbers, emails, phones, titles+names). Length limits on all text.
- Lab: status required; value required when Performed.
- Seriousness: at least one criterion or "Not serious", plus reviewer date, before it counts as reviewed.

## Demo mode
- Same features on browser-stored demo cases; add a few clearly fictional DEMO follow-ups, labs and seriousness reviews to the demo set. Reset restores them.

## Tests
- Unit: seriousness state evaluator (not assessed / legacy / serious / not serious; no inference from severity); lab row validation (Performed vs not); follow-up append/correction ordering; date rules; payload round-trip for each new section; Phase 1 tests still green.
- Manual (desktop + phone, demo and signed-in): add concomitant med with brand name → save → refresh; tick two seriousness criteria with notes → refresh → reviewer/date shown, Hartwig untouched; add CBC Performed and RFT Not available → refresh; add two follow-ups, add a correction → earlier entry still visible; check audit history lists each change; confirm a second unapproved account sees nothing; exports include new sections.

## Decisions needing guide / hospital approval
1. Whether reviewer must be a pharmacist/physician role (currently any approved user) and whether seriousness needs a second reviewer.
2. Allowed date window for follow-ups/labs relative to onset/report date.
3. Whether follow-up corrections or deletions are allowed at all, and by whom.
4. Exact lab panel list and whether test names should be picked from a fixed protocol list.
5. Whether brand names may be stored (could indirectly narrow pharmacy/site).
6. Whether exports may include lab values and follow-up notes, and in what form.
7. How to handle legacy "serious" tick boxes — re-review all, or accept as-is with a flag.

## Technical details
- Migrations (additive only, no drops):
  - `0003_concomitant_brand`: `case_drugs.brand_name text not null default ''`.
  - `0004_seriousness`: `case_seriousness` (id, case_id FK unique, criteria text[] with value check, not_serious bool, evidence text, reviewed_by uuid default auth.uid(), review_date date, timestamps).
  - `0005_lab_investigations`: `case_labs` (id, case_id FK, panel, test_name, value text, unit, reference_range text, measured_at timestamptz, status check in three values, remarks, position, timestamps).
  - `0006_followups`: `case_followups` (id, case_id FK, followup_date, status check in five values, treatment_changes, notes, corrects_id self-FK null, recorded_by default auth.uid(), created_at). Update policy: none (append-only); delete: admin only.
- Each table: GRANTs to authenticated/service_role, RLS with the same restrictive "Approved users only" policy plus can_read_case / can_edit_case policies, touch_updated_at and write_audit triggers.
- Extend `save_adr_case` (CREATE OR REPLACE, backward-compatible: sections only touched when present in payload) for brand_name, seriousness and labs; follow-ups saved through a separate insert so history cannot be overwritten by a case save.
- Files: `src/lib/adr/types.ts`, `store.ts` (load/save mapping), `demo.ts`, `derive.ts`/`export.ts`, new `src/lib/adr/seriousness.ts` and `clinical-validation.ts` (pure), `CaseForm.tsx` (brand field), new `src/components/adr/SeriousnessPanel.tsx`, `LabInvestigations.tsx`, `FollowUpTimeline.tsx`, `src/routes/cases.$id.tsx`, `index.tsx`/`reports.tsx` (serious counts), new `src/test/clinical-data.test.ts`, `AGENTS.md`, `roadmap.md`.
- No AI, no auto-classification, no changes to assessment scoring or Phase 1 completion logic.
