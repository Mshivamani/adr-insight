# Phase 1 — Assessment reliability

- Keep the existing worksheets and scoring methodology; add an unselected response distinct from No and Unknown.
- Require explicit item review plus reviewer confirmation before completion. Naranjo with all Unknown remains incomplete. WHO pending/unassessable remains distinct and does not count as completed; Hartwig Unknown and Schumock Unknown without a supported positive decision remain incomplete.
- Preserve saved answers, including legacy booleans, without assuming historic defaults were reviewed. Legacy worksheets require re-review before counting as complete.
- Save incomplete answers as drafts through the existing case-linked assessment storage, with no schema changes or deletion of legacy records. Use one shared validity check for worksheet results, saved payloads, exports, and dashboard counts.
- Add targeted scoring, boundary, completion, legacy, and round-trip tests; verify worksheet save/refresh/reopen on desktop and mobile. Verify authenticated saving when a test session is available; report any blocker honestly.

## Technical details
- Add versioned per-scale review metadata inside existing assessment answer JSON. Preserve existing answer shapes for compatibility.
- Keep the mathematical scoring functions unchanged; gate their displayed/persisted final results through a pure completion evaluator.
- No AI, permission, methodology, or unrelated screen changes.