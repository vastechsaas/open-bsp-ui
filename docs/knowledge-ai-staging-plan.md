# Knowledge & AI — frontend slice

Planning date: 17 December 2026 (Asia/Karachi). Tracking:
https://trello.com/c/Fc9M8vPT/104-staging-knowledge-ai-qa-behavior-and-no-send-test
Canonical plan:
https://github.com/vastechsaas/open-bsp-api/blob/codex/knowledge-ai-backend/docs/knowledge-ai-staging-plan.md

Frontend branch: `codex/knowledge-ai-ui`, from `origin/meta_vista_frontend`
(`cb8b55f` at planning). Backend branch: `codex/knowledge-ai-backend`, from
`origin/meta_vista_backend` (`f05e55b` at planning).

## Scope

- One Knowledge & AI module with Q&A, Behavior and Test tabs, matching Social
  Connect styles rather than copying the reference branding.
- Q&A: question variations, answer, source, category/tags, branch/scope, Draft/
  Published/Disabled state, explicit publish and prior revisions. Existing
  published answers remain active until a reviewed draft is published.
- Owner/Admin management, with backend authorization as the enforcement
  boundary.
- Use shared server pagination/search/filter patterns, standard 10/25/50
  options, and loading/error/empty/mobile/light/dark states. No client-side
  full-list pagination or per-row network request pattern.
- Behavior edits an existing selected agent without exposing/replacing its key,
  provider configuration, tools or activation state. Welcome, tone, language,
  allowed topics and honest fallback are separate from factual knowledge.
- Test is no-send and shows retrieved sources/revisions, latency and available
  usage. Draft preview is explicit and isolated from published live knowledge.
  Keep bounded session history in browser memory and explain refresh clears it.
- No real contacts/conversations/messages are created. No send/write tools,
  callback promises, automatic handoff, activation or routing changes.

## Dependencies and delivery

Backend schema/RPC/runtime support is implemented and validated first with the
feature disabled. Apply its migration locally and sync generated types once,
then build this dependent UI. Use the existing staging PSDF/Optica canary only
after no-send checks and content review; preserve the current pilot until an
explicit switch. Do not enable a second responder.

The current FAQ pilot is eight backend commits ahead of staging. Selectively
port necessary foundations; do not blindly merge unrelated Shopify/routing work.

Verify direct general hours, hours-to-Islamabad topic switching, branch-aware
doctor follow-ups, Urdu/Roman Urdu aliases, missing/ambiguous data, prompt
injection, draft isolation, cross-tenant rejection and Test no-send guarantees.
Run focused checks per batch and one full UI validation before delivery.

Website/document ingestion, vectorization, voice and workflow-builder extensions
are deferred. Reference screenshots and all acceptance checklists are on Trello.

Planning only: no frontend implementation, deployment, merge to staging/Main or
Oracle/production change has been performed by this planning task.
