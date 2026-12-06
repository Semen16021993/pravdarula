<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Keep the three-screen introduction in a separate presentation component before mounting the existing constructor; this preserves the order workflow and its saved state.
- Use a shared DocumentCard with descriptions from a browser-safe catalog module wherever individual documents appear; this keeps flip behavior and fixed-size internal scrolling consistent without affecting purchase or download actions.
- Use shared ComplexDownloads for paid results and cabinet purchases; the original preparation PDF and remaining materials must have the same delivery layout in both views.
- Use shared BrochureCover with CDN pointers extracted from each original file's first page; thumbnails stay consistent across paid material lists without exposing complete documents.
- Use shared BrandLogo with the transparent CDN asset as a CSS mask colored by the heading token; fixed dimensions and separate header captions keep branding consistent without shifting navigation.
- Scope responsive controls to app-shell, use zero-minimum content tracks and container queries for document layouts; nested documents must fit their available width rather than the viewport alone.
- Size mobile introduction media against small viewport height and keep its actions sticky with safe-area clearance; browser bars must not hide navigation or force smaller body text.
- Personal cabinet: login (email one-time code) gates / before Onboarding; per-user form and purchases live in the cabinets table, localStorage is only a per-user cache — so documents can be re-downloaded on any device.
- Frontend demo requires both the Preview build flag and this project's verified hostname after hydration; lazy demo imports are eliminated by the Yandex build's false flag so production cannot load mock users or purchases.
- Production form defaults are empty and must never import Preview fixtures; user/server values alone populate real forms to prevent synthetic data being saved to YDB.
- Preview questionnaires also start from emptyForm and use a separate versioned cache without old demo prefills; generation fixtures remain test-only and entered values persist.
- Initialize site analytics once after hydration and only on the production domain allowlist; this keeps browser APIs out of SSR and Preview traffic out of live reports.
- Every image the live site must show is imported from `src/assets` so it ships inside the build; Lovable asset-proxy paths (`/__l5e/assets-v1/...`) answer only on Lovable hosting and 404 on Yandex, so the release preflight rejects any such reference whose file is not also bundled.
- Universal Yandex releases use bundler dependency metadata, literal API/Gateway inventory, full Function config read-back, pinned version tags and exact-artifact compatibility evidence before activation; this prevents silent omissions or immediate $latest activation.
- Live payment activation is an explicit release configuration transition with a pinned Lockbox binding; compare candidates against that narrow target and persist the active configuration hash, while preserving the original version for rollback.
- Read release file lists with Git -z and NUL delimiters; literal UTF-8 paths must reach classification and exact-hash review without quotePath escaping.
- Persist pending releases and checksummed recovery snapshots before cloud writes; locally rehearsed recovery restores static files, the pinned Function/Gateway and the previous manifest, while uncertain YDB changes stop automated code rollback.
- Apply only separately approved, preflighted single-statement idempotent additive YDB migrations with complete schema postconditions; destructive DDL stays blocked until an external recovery workflow is implemented and rehearsed.
- Personal-data consent: legal texts and versions live in src/lib/legal.ts; each "Далее" on the questionnaire inserts a row into YDB `consents` via POST /api/consents, and the server accepts only versions it lists — bump both together when a text changes so every record names the exact text shown.
- YDB migration postconditions compare declared structure (column names/types, primary key, index names) only; YDB-assigned storage/partition defaults are then recorded as the accepted schema, because they cannot be known before creation.
- Consent registry is owner-only: the server checks the session email against ADMIN_EMAILS (default in yandex-api/index.ts) on GET /api/admin/consents; the client list in src/lib/cabinet.ts only toggles the tab, so keep both in sync.
- Keep questionnaire validation and one-time login-email prefilling in a browser-safe helper; validate both the Next action and progress navigation, and persist initialization so deleted or replaced emails are not auto-restored.
- Apply mobile no-orphan spacing after hydration to presentation text only, restoring ordinary spaces on desktop; never transform form values or generated documents.
