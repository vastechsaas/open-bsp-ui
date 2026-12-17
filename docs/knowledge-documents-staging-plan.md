# Document upload — frontend staging slice

Tracking:
https://trello.com/c/tvY6bPaF/105-staging-document-upload-extraction-and-reviewed-qa-publishing
Parent Knowledge & AI: https://trello.com/c/Fc9M8vPT

## Status and branches

Planning only. No feature implementation, deployment or production approval.
Frontend branch: `codex/trello-105-documents-ui`, from staging `696065f`.
Backend branch: `codex/trello-105-documents-backend`, from staging `f05e55b`.
Canonical full design:
https://github.com/vastechsaas/open-bsp-api/blob/codex/trello-105-documents-backend/docs/knowledge-documents-staging-plan.md

## Scope

- Add Documents beside Q&A, Behavior and Test in the existing Knowledge & AI
  workspace, Owner/Admin only.
- Upload title/file plus optional category/branch/source note. Proposed formats:
  DOCX, text-based PDF, TXT/Markdown; limits are server-enforced and require the
  backend parser spike.
- Paginated document list using existing server contract (10/25/50); filter
  before total/page counting. Include title, document version, processing state,
  update time and linked draft counts without N+1 requests.
- Persistent progress/status restored after refresh and org switching. Loading,
  extracting, optional AI generation, ready-for-review, empty, failure and
  actionable retry states; no optimistic Ready/Published.
- Review extracted text with page/section provenance. Explicit optional metered
  Generate Q&A drafts; no provider required for text extraction or manual
  creation of drafts.
- Edit/reject linked answers through existing Q&A controls. Select reviewed
  drafts and explicitly publish; published-only Test remains isolated from draft
  preview.
- Source replacement creates new review work, never silently replaces approved
  answers. Surface conflicts with curated/edited answers. Disable source warns
  about linked answers and blocks their retrieval without discarding history.
- Explain that uploading, saving and publishing do not activate the AI agent.
  Product prices/stock remain Shopify data. No chat sends, number/webhook
  changes or PSDF activation.
- Match Social Connect responsive/light/dark styling, labels, keyboard access
  and all supported UI locales; preserve existing Activity, chat and knowledge
  permissions.

## Dependency and acceptance gates

Backend Knowledge foundation is deployed on staging but not in backend staging
source. Integrate/reconcile only required #104 foundation before document
schema/worker support; do not blindly redeploy agent-client/webhooks. Backend
contracts/generated types must be ready before dependent UI
implementation/deployment. Use canonical plan for source lifecycle, limits, job
idempotency, security and rollback. One feature-generated migration and type
sync from backend when needed; no schema work in this planning task. Test
permissions/tenant switching, pagination/counts, progress after refresh,
interrupted/failed jobs, extracted-source rendering without executable content,
draft review/replacement/conflicts, no-provider path, explicit publication,
source disable and unchanged no-send Test behavior. Focused checks per batch,
full frontend validation once before delivery; no full suite required for this
Markdown-only plan. Backend-first staging deployment at acifbsuxmpdtlhbsvhlj
with processing disabled until UI ready; canary in existing isolated Shop Optica
test context only. Keep production/Main/Oracle and PSDF chatbot unchanged.
Reference screenshots are on #104: visible OmniChat Stack UI only, not a
verified document backend.

## Effort

Combined feature estimate: 5–8 engineering days after parser/dependency
validation; re-estimate if another runtime/formats are required. Planning does
not authorize a live deployment.
