<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture

- Demo cases live browser-only (localStorage); real records live in Lovable Cloud behind sign-in, admin approval and RLS. Why: fictional teaching data must never mix with study records.
- Causality, severity and preventability values are always computed by the pure functions in `src/lib/adr/assessments.ts`, never typed in by hand. Why: a research protocol needs a reproducible, auditable trail from answers to score.
- Gate final assessment results and counts through `completion.ts`; persist versioned review metadata in the existing answer JSON envelope. Why: unanswered and legacy defaults must not imply completed review, and drafts must retain case linkage without schema changes.
- Follow-ups (append-only) and the seriousness review are saved separately from the case-save routine, and seriousness state comes only from `pvCapture.ts` reviewer input. Why: case edits must never overwrite follow-up history, and seriousness must never be inferred from severity, outcome or the legacy flag.
