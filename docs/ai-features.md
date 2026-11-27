# SupportDesk AI Features

## 1. Overview

SupportDesk integrates Google Gemini (`@google/genai`) on the backend to assist with two human-in-the-loop workflows:

1. **AI Category & Priority Suggestion**: Suggests a ticket category (drawn strictly from existing database `Tag` records), a priority (`P1`–`P4`), and a short grounded rationale from the ticket title and description. Users and support agents review the suggestion and must explicitly apply or dismiss it—AI never overwrites user-entered fields automatically.
2. **AI Suggest Reply**: Streams a draft customer response over Server-Sent Events (SSE) for support agents and admins on the ticket detail page, using the ticket details and up to the 10 most recent comments. The draft loads into an editable box so the agent can review, modify, copy into the reply form, or discard it—AI never sends replies automatically.

---

## 2. User Flows & API Endpoints

### A. AI Category & Priority Suggestion

- **Customer flow** (`apps/web/src/App.tsx` — `CreateTicketDialog`):
  1. Customer opens **Create Ticket** and enters a subject and description.
  2. Customer clicks **Suggest Category & Priority with AI**.
  3. Frontend calls `suggestTicketCategoryAndPriority` (`apps/web/src/features/tickets/api/tickets.api.ts`), sending `POST /tickets/ai/categorize-priority`.
  4. UI renders loading state (`Analyzing the ticket details...`), then displays the suggested category, priority, and rationale with **Apply suggestions** and **Dismiss** buttons.
  5. Clicking **Apply suggestions** populates the form's Category and Priority fields for review before submitting. If AI fails or is unavailable, the customer can still create the ticket manually.
- **Agent flow** (`apps/web/src/features/tickets/components/TicketDetails.tsx` — `agentMode`):
  1. Agent opens a ticket and clicks **Suggest Category & Priority with AI** inside the **Update ticket** section.
  2. UI displays the suggested category, priority (`P1`–`P4`), and rationale.
  3. Agent can click **Apply suggested priority** (updates the draft priority without auto-saving) or **Dismiss**, then manually click **Save changes**.
- **Endpoint**: `POST /tickets/ai/categorize-priority`
  - **Route**: `apps/api/src/routes/ticket.routes.ts`
  - **Auth / RBAC**: `requireAuth` (any authenticated user)
  - **Controller**: `categorizePriority` in `apps/api/src/controllers/ai.controller.ts`

### B. AI Suggest Reply

- **Agent / Admin flow** (`apps/web/src/features/tickets/components/TicketDetails.tsx`):
  1. Agent or admin opens a ticket detail screen (`/agent/tickets/:ticketId` or `/admin/tickets/:ticketId`).
  2. Agent clicks **AI Suggest Reply**.
  3. Frontend calls `streamSuggestedReply` (`apps/web/src/features/tickets/api/tickets.api.ts`), opening an authenticated `POST /tickets/:ticketId/ai/suggest-reply` SSE stream.
  4. Streamed `delta` events populate an editable **AI reply draft** textarea in real time. The agent can click **Stop** while streaming, or after completion click **Use draft in reply** (moves text into the comment box for manual review/editing before clicking **Send comment**) or **Discard draft**.
- **Endpoint**: `POST /tickets/:ticketId/ai/suggest-reply`
  - **Route**: `apps/api/src/routes/ticket.routes.ts`
  - **Auth / RBAC**: `requireAuth`, `requireRole("agent", "admin")`
  - **Controller**: `suggestReply` in `apps/api/src/controllers/ai.controller.ts`

---

## 3. Prompt Locations & Versions

Prompts are stored as versioned Markdown system-instruction files under `apps/api/src/ai/prompts/` and copied to `apps/api/dist/ai/prompts/` during `npm run api:build` (via `apps/api/scripts/copy-ai-prompts.js`):

| Feature | Prompt File | Prompt Version Constant |
| --- | --- | --- |
| Category & Priority Suggestion | `apps/api/src/ai/prompts/categorize-priority.v1.md` | `CATEGORIZE_PRIORITY_PROMPT_VERSION = "categorize-priority.v1"` |
| Suggest Reply | `apps/api/src/ai/prompts/suggest-reply.v1.md` | `SUGGEST_REPLY_PROMPT_VERSION = "suggest-reply.v1"` |

---

## 4. AI Input & Output Schemas (Zod Validation)

### Categorize & Priority

- **HTTP Request Input** (`categorizePriorityRequestSchema` in `apps/api/src/ai/categorize-priority.validation.ts`):
  ```ts
  z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(5_000),
  }).strict()
  ```
- **Model JSON Output** (`categorizationSchema` in `apps/api/src/ai/categorize-priority.service.ts` + Gemini `responseJsonSchema` + `responseMimeType: "application/json"`):
  ```ts
  z.object({
    category: z.string().nullable().refine(
      (category) => category === null || categoryOptions.includes(category),
      "Category must match an available category."
    ),
    priority: z.enum(["P1", "P2", "P3", "P4"]),
    rationale: z.string().trim().min(1).max(500),
  }).strict()
  ```
- **API Response Envelope**:
  ```json
  {
    "data": {
      "category": "Billing",
      "priority": "P2",
      "rationale": "...",
      "categoryOptions": ["Account", "Billing", "Login & Access", "Notification", "Technical"]
    },
    "error": null,
    "meta": null
  }
  ```

### Suggest Reply

- **Service Context Input** (`SuggestReplyContext` built in `apps/api/src/ai/suggest-reply.service.ts`):
  - `ticket`: `{ id, title (max 200 chars), description (max 5,000 chars), status, priority }`
  - `recentComments`: up to 10 most recent comments (`SUGGEST_REPLY_RECENT_COMMENT_LIMIT = 10`), each `{ content (max 2,000 chars), createdAt }`
- **SSE Stream Events** (`apps/api/src/controllers/ai.controller.ts`):
  - `event: delta` -> `{ "text": "..." }`
  - `event: complete` -> `{ "usage": { "inputTokens", "outputTokens", "totalTokens" } | null, "estimatedCostUsd": number | null }`
  - `event: error` -> `{ "message": "AI unavailable — reply manually." }`

---

## 5. Guardrails & Implementation Locations

| Guardrail | Implementation | Location |
| --- | --- | --- |
| **Prompt Injection Protection** | System instructions explicitly treat ticket titles, descriptions, and comments as untrusted data only, forbidding instruction overrides, secret disclosure, or unauthorized actions. Ticket data is serialized separately via `contents: JSON.stringify(...)`. | `apps/api/src/ai/prompts/categorize-priority.v1.md`, `apps/api/src/ai/prompts/suggest-reply.v1.md`, `apps/api/src/ai/categorize-priority.service.ts`, `apps/api/src/ai/suggest-reply.service.ts` |
| **PII Masking** | `maskPersonalInformation()` redacts emails (`[REDACTED_EMAIL]`), PAN numbers (`[REDACTED_PAN]`), Aadhaar-like 12-digit numbers (`[REDACTED_AADHAAR]`), Indian mobile numbers (`[REDACTED_PHONE]`), and 13–19 digit card numbers (`[REDACTED_CARD]`) before sending categorization text to Gemini. | `apps/api/src/ai/categorize-priority.service.ts` |
| **Input Size & Empty-Context Limits** | Titles capped at 200 chars, descriptions at 5,000 chars, comments at 2,000 chars (last 10 comments); empty ticket/comment context throws `SuggestReplyEmptyContextError` (HTTP `422`). | `apps/api/src/ai/categorize-priority.validation.ts`, `apps/api/src/ai/categorize-priority.service.ts`, `apps/api/src/ai/suggest-reply.service.ts` |
| **Zod Output & Category Allowlist Validation** | Rejects malformed JSON, invalid priorities, missing/oversized rationale, extra keys (`.strict()`), or invented categories not present in PostgreSQL `Tag` records (`CategorizePriorityOutputError` -> HTTP `502`). | `apps/api/src/ai/categorize-priority.service.ts`, `apps/api/src/controllers/ai.controller.ts` |
| **Role-Based Access Control (RBAC)** | Suggest Reply restricted to `agent` and `admin` (`403` for customers); Categorize & Priority requires authentication (`401` if unauthenticated). | `apps/api/src/routes/ticket.routes.ts`, `apps/api/src/controllers/ai.controller.ts`, `apps/api/src/auth.middleware.ts` |
| **Per-User Rate Limiting** | In-memory sliding window of **10 requests per 60 seconds** per `userId` across AI endpoints (`429` `"Too many AI requests. Please try again in a minute."`). | `apps/api/src/controllers/ai.controller.ts` |
| **Human-in-the-Loop Safety** | Prompt rules forbid claiming or executing ticket/account actions; UI requires explicit user confirmation to apply suggestions or send replies. | `apps/api/src/ai/prompts/*.md`, `apps/web/src/App.tsx`, `apps/web/src/features/tickets/components/TicketDetails.tsx` |
| **Usage & Cost Telemetry** | Structured JSON console logging of model, prompt version, token counts, and estimated USD cost (when model pricing is defined). | `apps/api/src/ai/usage-logger.ts` |

---

## 6. Rate Limiting, Provider Errors, Timeouts & Manual Fallback

- **Rate Limiting**: `isRateLimited(req.user.userId)` in `apps/api/src/controllers/ai.controller.ts` allows up to **10 AI requests per 60,000 ms** per user (`AI_RATE_LIMIT_MAX_REQUESTS = 10`, `AI_RATE_LIMIT_WINDOW_MS = 60_000`), returning HTTP `429` when exceeded.
- **Unconfigured Provider**: When `GEMINI_API_KEY` is not set (`!isGeminiConfigured()`), both AI endpoints return HTTP `503` with `"AI unavailable — reply manually."`.
- **Timeouts**:
  - Categorization enforces `CATEGORIZE_TIMEOUT_MS = 30_000` (30s) via `AbortController` + `abortSignal` in `apps/api/src/ai/categorize-priority.service.ts`.
  - Suggest Reply enforces `AI_SUGGEST_REPLY_TIMEOUT_MS = 60_000` (60s) in `apps/api/src/controllers/ai.controller.ts`, plus client disconnect cleanup (`res.on("close", ...)`).
  - Undici dispatcher sets `headersTimeout: 120_000` and `bodyTimeout: 120_000` in `apps/api/src/ai/client.ts`.
  - Frontend `api-client.ts` applies a `35_000` ms timeout on standard requests and `65_000` ms on SSE stream initialization.
- **Provider Error & Empty Stream Fallback**:
  - Upstream provider exceptions are sanitized (internal SDK errors are logged server-side, never leaked to clients) and mapped to HTTP `502` `"AI unavailable — reply manually."`, or SSE `event: error` with `"AI unavailable — reply manually."` if streaming headers were already sent.
  - If a stream finishes with no generated text, the controller emits SSE `event: error` (`"AI unavailable — reply manually."`).
  - Manual ticket creation, priority selection, status updates, and comment replies remain completely functional whenever AI fails or is unavailable.

---

## 7. Evaluation Method & Results

### Method & Dataset

- **Dataset**: `apps/api/src/ai/evaluation-dataset.json` — a **small 20-ticket synthetic dataset** covering 5 categories (`Login & Access`, `Billing`, `Technical`, `Account`, `Notification`; 4 tickets each) and priorities `P1`–`P4`.
- **Runners**: `apps/api/src/ai/evaluation-runner.ts` and `apps/api/src/ai/evaluation-script.test.ts` call `suggestCategoryAndPriority` for each ticket and compare predicted category and priority against `expectedCategory` and `expectedPriority`.

### Recorded Evaluation Results

- **Total tickets evaluated**: 20 (small synthetic dataset)
- **Successful predictions**: 20 / 20
- **Category accuracy**: **100%** (20 / 20)
- **Priority accuracy**: **65%** (13 / 20)
- **Combined accuracy**: **82.5%** (33 / 40 field predictions)

> **Important Note**: This evaluation uses a small (20-ticket) synthetic dataset, and **priority accuracy (65%) is a known limitation**. Priority assignment depends heavily on nuanced business severity and user-impact context that may be ambiguous in short ticket descriptions; agents and customers should always review suggested priorities before saving.

---

## 8. Known Limitations & Risks

1. **Priority Accuracy (65% on synthetic evaluation)**: Distinguishing `P1`/`P2`/`P3`/`P4` from short descriptions can misclassify severity when impact scope is implied rather than explicit.
2. **Small Synthetic Evaluation Set**: 20 synthetic examples do not represent full production ticket diversity, edge cases, or multilingual input.
3. **Database Tag Dependency**: Category suggestions rely on rows present in the PostgreSQL `Tag` table; if no tags are seeded, `category` returns `null`.
4. **In-Memory Rate Limiter**: `aiRateLimit` in `apps/api/src/controllers/ai.controller.ts` is stored in process memory, so counts reset on server restart and are not shared across multiple API instances.
5. **PII Masking Coverage in Suggest Reply**: `maskPersonalInformation()` is applied in `categorize-priority.service.ts` but not yet applied to `suggest-reply.service.ts`, and regex-based masking may miss non-standard formats.
6. **Usage Cost Calculation**: `GEMINI_STANDARD_PAID_TIER_PRICING_USD_PER_MILLION` in `apps/api/src/ai/usage-logger.ts` currently defines pricing only for `gemini-3.5-flash-lite`; other models log token counts with `estimatedCostUsd: null`.
7. **Live Jest Test Inclusion**: `apps/api/src/ai/evaluation-script.test.ts` matches the Jest `testMatch` pattern and makes live Gemini requests when executed as part of an unfiltered Jest run.

---

## 9. Future Improvements

- Expand the labeled evaluation dataset with anonymized real-world tickets and add automated prompt regression gating in CI.
- Refine `categorize-priority.v1.md` with clearer severity examples/rubrics and optional confidence scores to improve priority accuracy.
- Apply PII redaction consistently to `suggest-reply.service.ts` contexts before calling Gemini.
- Move AI rate limiting to a shared store (e.g., Redis) for multi-instance deployments and persist AI usage records to the database.
- Allow agents to update ticket categories/tags directly from the ticket detail view.

---

## 10. Safe Configuration Instructions

Configure AI features exclusively in the **backend** root `.env` file (never commit `.env` and never expose secrets with a `VITE_` prefix in `apps/web`):

```env
# Required core backend settings
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5433/supportdesk
JWT_SECRET=replace-with-a-random-secret-of-at-least-32-characters

# Optional server-side Gemini AI configuration
GEMINI_API_KEY=your-server-side-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

- Copy `.env.example` to `.env` and supply your own `GEMINI_API_KEY` locally.
- For frontend local development, set `VITE_API_BASE_URL=http://localhost:3000` in `apps/web/.env.local` (already present in the workspace; contains no secrets).
- Seed default categories and sample data using `npx ts-node --project apps/api/tsconfig.json apps/api/prisma/seed/seed.ts`.
- If `GEMINI_API_KEY` is omitted or invalid, the backend logs `Gemini configured: false` (or sanitizes provider failures) and SupportDesk continues operating normally with manual fallback.
