# Knowledge & AI redesign — Trello #107

Tracking: https://trello.com/c/GAoDFF6F

Feature branch: `codex/knowledge-ai-redesign-staging`, based on
`meta_vista_frontend` at `bedb8a6`.

## Scope

- Q&A: compact expandable question rows, state badges, category/branch/status
  filters, existing editor, version history and explicit publish confirmations.
- Behavior: grouped identity/language and response fields, checkbox language
  chips, separate default language, preview and save feedback.
- Test: explicit Lookup only / Generate with AI controls, charge notice,
  scrollable conversation, per-turn source evidence and desktop source panel.
- Documents: collapsible upload form, compact responsive list, processing
  badges and existing review/retry/version/publish workflow.

The shared sidebar and theme tokens stay unchanged. Layout adapts to mobile,
and all new text is translated into English, Portuguese, French and Swahili
with Spanish source keys. Keyboard focus, status/error messages and existing
server pagination are retained.

This is not a database or backend release. Permissions, organization feature
switches, retry behavior, knowledge retrieval, paid-provider routing and
chatbot activation are unchanged. No sample business answers are imported.

## Design adaptations

The mockups are visual guidance, not invented API data. Documents continue to
show their real processing state: Ready for review does NOT mean Published.
The backend does not expose per-file published counts, so the list does not
invent them. The existing separate review screen holds version selection,
manual drafts, explicit AI generation approval, conflicts and publication.

Website import and Voice Test are excluded.

## Validation

- `npm run validate:quick`: 563 tests, generated DB-type synchronization,
  changed-file formatting and lint.
- `npm run validate`: full tests, DB-type synchronization, repository lint,
  TypeScript and Vite production build.
- `tests/knowledge-redesign.browser.mjs`: isolated browser checks for all four
  sections at 390px and 1440px, in light and dark modes. Backend responses are
  mocked; no customer information, messages, uploads or AI calls are involved.

Recorded result: 563 tests passed; 16 browser scenarios passed without page
errors or horizontal overflow. Full validation passed with zero lint errors
(405 existing repository warnings); the changed UI/test files lint clean.

To repeat the browser checks, start Vite locally with
`VITE_SUPABASE_URL=http://127.0.0.1:59999` and
`VITE_SUPABASE_ANON_KEY=local-fixture-only` on port 5178.
Set `PLAYWRIGHT_MODULE_PATH` to the installed Playwright `index.mjs` and run
`node tests/knowledge-redesign.browser.mjs`.
An optional `KNOWLEDGE_SCREENSHOT_DIR` saves screenshots.
Do not use real project credentials with this fixture.

## Delivery

Staging frontend only, through its existing Vercel Git integration.
Production Main and Oracle require separate approval.
No backend deployment or Supabase CLI access is needed.

The user will attach the eight approved desktop/mobile PNGs to Trello later.
