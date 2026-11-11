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

- Case data lives browser-only (localStorage) in two isolated workspaces, `demo` and `local`; there is no server, no auth and no shared persistence. Why: the tool is used for teaching demos and must never hold patient data on a server. Add Lovable Cloud only when the user asks for real accounts and shared storage.
- Causality, severity and preventability values are always computed by the pure functions in `src/lib/adr/assessments.ts`, never typed in by hand. Why: a research protocol needs a reproducible, auditable trail from answers to score.
- Gate final assessment results and counts through `completion.ts`; persist versioned review metadata in the existing answer JSON envelope. Why: unanswered and legacy defaults must not imply completed review, and drafts must retain case linkage without schema changes.

