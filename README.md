# DevSpeak — CEFR-Adaptive Technical English Platform for Software Engineers

**DevSpeak** is a production-grade, full-stack linguistic training platform purpose-built for software engineers preparing to work, collaborate, and interview in international distributed teams (CEFR **A1** through **C2**).

It is engineered to satisfy two strict mandates simultaneously:
1. **Daily Production Training Tool**: Full persistence of CEFR progression, guided **Today's 10-Minute Mission**, **Krashen `i+1` Work Chunks**, 3-tier **Progressive Retrieval Hints**, guided **15s Warm-up Shadowing**, roleplay transcripts, 3-tier asynchronous writing rewrites, semantic recurring-error deduplication (`pattern_key` SHA-256 fingerprints), smart category-interleaved **SM-2 Spaced Repetition**, and an ethical weekly **Streak Freeze** habit engine.
2. **Auditable Engineering Portfolio Piece**: Zero-login **Live Pedagogical Preview** on `/`, Linear/Vercel minimal Focus-Mode App Shell with `Ctrl/Cmd + K` Command Palette, strict TypeScript (`strict: true`, zero `any`), defense-in-depth prompt-injection and secret-redaction guardrails, forced Row Level Security (`ENABLE + FORCE ROW LEVEL SECURITY`) + column-level PostgreSQL privileges across all 9 tables, 2-tier LLM model routing, and comprehensive Vitest unit tests.

---

## System Architecture

```mermaid
flowchart TD
    subgraph Client["Next.js 16 App Router Client (Linear/Vercel Focus Shell)"]
        UI_LAND["Landing + Zero-Login Live Pedagogical Preview (A1 / B2 / C1)"]
        UI_CMD["Slim Sidebar + Mobile Nav + Ctrl/Cmd+K Command Palette"]
        UI_ONB["Dual Onboarding (EF SET Import + Adaptive 12-Item Test)"]
        UI_DASH["3-Tier Dashboard: Hero Action, Metrics Strip & 10-Min Mission"]
        UI_SIM["Remote Work Simulator (Focus Mode, 3-Tier Hints, Auto-TTS)"]
        UI_ASYNC["Async Writing Lab (Slack, PRs, Tickets, Mini-RFCs)"]
        UI_SPEAK["Speaking Lab (15s Warm-Up Shadowing | 60s Oral Drill Tabs)"]
        UI_SRS["Error Vault & Category-Interleaved Active SM-2 Queue"]
        UI_PROF["Developer Profile (4-Skill Mastery, Streak Freeze, Work Chunks)"]
    end

    subgraph Server["Authenticated Route Handlers (Server-Only)"]
        AUTH_MW["Supabase SSR Proxy, Session Guard & Redirect Sanitizer"]
        ZOD_IN["Shared Zod Input Validation"]
        GUARD["Security Guardrail: Secret Redaction + XML Sample Isolation"]
        QUOTA["SECURITY DEFINER Quota RPC (consume_daily_quota)"]
        MATRIX["CEFR A1-C2 Matrix + Krashen i+1 Chunking Injector"]
        STRUCT["Strict JSON Schema Runner + 35s Timeout + SafeParse Retry"]
        ENGAGE["Atomic Row-Locked Engagement RPC (apply_profile_engagement)"]
    end

    subgraph AI["Decoupled 2-Tier AI Layer (lib/ai/provider.ts)"]
        FAST["Fast Tier: muse-ember-1.1 (Interactive Turns & SRS Grading)"]
        SMART["Smart Tier: muse-spark-1.3 (Placement, Reports, Async & Oral)"]
        GEMINI["Optional Fallback: Gemini 2.5 Flash"]
    end

    subgraph DB["Supabase (PostgreSQL 15+ & Auth)"]
        SUPA_AUTH["Supabase Auth (Google OAuth + GitHub OAuth + Email/Password)"]
        PG["9 PostgreSQL Tables (ENABLE + FORCE RLS + Column-Level Grants)"]
        RPC["Atomic RPCs: consume_daily_quota, upsert_error_vault_item, apply_profile_engagement"]
    end

    UI_ONB & UI_DASH & UI_SIM & UI_ASYNC & UI_SPEAK & UI_SRS & UI_PROF --> AUTH_MW
    UI_CMD --> UI_DASH & UI_SIM & UI_ASYNC & UI_SPEAK & UI_SRS & UI_PROF
    AUTH_MW --> ZOD_IN --> GUARD --> QUOTA --> MATRIX --> STRUCT --> ENGAGE
    STRUCT --> FAST & SMART
    STRUCT -. "AI_PROVIDER=google" .-> GEMINI
    AUTH_MW --> SUPA_AUTH
    QUOTA & ENGAGE --> RPC --> PG
```

---

## Database Schema, Column-Level Grants & Forced RLS

All 9 user tables in [`supabase/migrations/`](./supabase/migrations) enforce `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, cross-entity parent ownership checks, and least-privilege `GRANT`s scoped strictly to `authenticated` (`(SELECT auth.uid())`), with zero privileges granted to `anon`:

1. [`0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql): Domain enums, 7 baseline tables, indexes, triggers, atomic RPCs, and RLS policies.
2. [`0002_fix_grants_and_rls.sql`](./supabase/migrations/0002_fix_grants_and_rls.sql): Idempotent least-privilege `GRANT`/`REVOKE` enforcement and profile backfill.
3. [`0003_oauth_profile_trigger.sql`](./supabase/migrations/0003_oauth_profile_trigger.sql): Incremental OAuth profile trigger resolving `display_name -> full_name -> name -> user_name -> email prefix` for Google & GitHub sign-ins.
4. [`0004_engagement_and_learning_science.sql`](./supabase/migrations/0004_engagement_and_learning_science.sql): SLA & ethical habit-loop schema adding `saved_chunks` (`i+1` Work Chunks), `user_milestones` (sober engineering badges), weekly XP, and 1-per-week automatic `Streak Freeze`.
5. [`0005_security_hardening.sql`](./supabase/migrations/0005_security_hardening.sql): Production multi-tenant hardening:
   - Revokes direct client `INSERT`/`UPDATE` on `daily_usage_quotas` and `user_milestones` (`SELECT`-only for `authenticated`).
   - Restricts `profiles` `INSERT`/`UPDATE` to column-level preference fields so clients cannot spoof `total_xp`, `weekly_xp`, `current_streak`, or `streak_freeze_available` via PostgREST.
   - Upgrades `consume_daily_quota` and introduces row-locked `apply_profile_engagement` (`SECURITY DEFINER`, `set search_path = public`) verifying milestones directly against PostgreSQL state.
   - Adds covering FK indexes and cross-entity parent-ownership checks on `session_turns`, `srs_review_logs`, and `error_vault_items`.

```mermaid
erDiagram
    PROFILES ||--o{ CEFR_ASSESSMENTS : "records"
    PROFILES ||--o{ PRACTICE_SESSIONS : "completes"
    PROFILES ||--o{ ERROR_VAULT_ITEMS : "accumulates"
    PROFILES ||--o{ SRS_REVIEW_LOGS : "reviews"
    PROFILES ||--o{ DAILY_USAGE_QUOTAS : "consumes"
    PROFILES ||--o{ SAVED_CHUNKS : "collects"
    PROFILES ||--o{ USER_MILESTONES : "unlocks"
    PRACTICE_SESSIONS ||--o{ SESSION_TURNS : "contains"
    PRACTICE_SESSIONS ||--o{ ERROR_VAULT_ITEMS : "surfaces"
    ERROR_VAULT_ITEMS ||--o{ SRS_REVIEW_LOGS : "schedules"
```

---

## CEFR Pedagogical Matrix & SLA Mechanics (A1–C2)

| CEFR Band | Pedagogical Mode | Engine & SLA Behavior |
| :--- | :--- | :--- |
| **A1 – A2** | *Foundation & Low Affective Filter* | Clear Spanish explanations; 3-tier **Progressive Retrieval Hints** (`Keywords → Sentence Starter → Model Example`); **15s Warm-up Shadowing** before free speaking; default `0.85x` Auto-TTS; Spanglish-to-English conversion. |
| **B1 – B2** | *Remote Work Readiness* | 100% English immersion (Spanish hint only on explicit request); Past Simple vs. Present Perfect status precision; active Hispanic false-friend detection (*actually, assist, compromise, pretend, depend of*); **Krashen `i+1` Work Chunks**. |
| **C1 – C2** | *Senior Global Communication* | 100% natural Senior/Staff register (`scaffolding: null`); rigorous evaluation of lexical precision, diplomatic hedging in PR/RFC disagreements, top-down executive synthesis, and quantified STAR narratives. |

---

## Key Architectural Decisions (ADRs)

1. **Two-Tier Model Routing & Strict JSON Schema Self-Healing**:
   - `lib/ai/provider.ts` connects to Meta Model API (`https://api.meta.ai/v1`, `supportsStructuredOutputs: true`) with **`muse-ember-1.1` (`AI_MODEL_FAST`)** for low-latency turns/SRS grading and **`muse-spark-1.3` (`AI_MODEL_SMART`)** for Placement, Session Reports, 3-Tier Async Rewrites, and Oral Delivery diagnostics (plus instant fallback to `@ai-sdk/google` via `AI_PROVIDER=google`).
   - Every Zod LLM output schema avoids `.optional()` (using explicit `.nullable()`) so JSON Schema `strict: true` succeeds 100% of the time, wrapped by `generateStrictStructuredObject` (35s timeout + JSON extraction + 1 self-correction retry).
2. **Semantic Error Deduplication & Category-Interleaved SM-2**:
   - Mistakes are hashed via `sha256(category + "::" + normalize(pattern_key))` and persisted atomically via `upsert_error_vault_item`.
   - `lib/srs/interleaving.ts` interleaves due reviews across distinct linguistic categories (`grammar`, `false_friend`, `phrasing`, `vocabulary`, `pronunciation_tip`) weighted by bucket depth and recurrence count to prevent consecutive-category fatigue.
3. **Defense-in-Depth Security & Operational Readiness**:
   - Pre-flight regex secret redaction (`lib/ai/guardrails.ts`), `<user_linguistic_sample>` XML prompt-injection isolation, `sanitizeNextPath` open-redirect protection, HTTP security headers in `next.config.mjs`, branded dark App Router error/404 boundaries, and secret-free readiness checks at `GET /api/health`.

---

## OAuth Setup (Google & GitHub in Supabase)

### Google OAuth
1. **Google Cloud Console (`APIs & Services → Credentials`)**:
   - Create an **OAuth client ID (Web application)**:
     - **Authorized JavaScript origins**: `http://localhost:3000` and `https://<your-domain>.vercel.app`
     - **Authorized redirect URIs**: `https://<your-project-ref>.supabase.co/auth/v1/callback`
2. **Supabase Dashboard (`Authentication → Providers → Google`)**:
   - Enable Google and paste the **Client ID** and **Client Secret**.

### GitHub OAuth (Optional)
1. **GitHub (`Settings → Developer settings → OAuth Apps`)**:
   - **Homepage URL**: `https://<your-domain>.vercel.app` (or `http://localhost:3000`)
   - **Authorization callback URL**: `https://<your-project-ref>.supabase.co/auth/v1/callback`
2. **Supabase Dashboard (`Authentication → Providers → GitHub`)**:
   - Enable GitHub and paste the **Client ID** and **Client Secret**.

### Supabase URL Configuration (`Authentication → URL Configuration`)
- **Site URL**: `https://<your-domain>.vercel.app` (or `http://localhost:3000` in local dev)
- **Redirect URLs**:
  - `http://localhost:3000/auth/callback`
  - `https://<your-domain>.vercel.app/auth/callback`
  - `https://*-<your-vercel-team-slug>.vercel.app/auth/callback` *(optional for Preview URLs)*

---

## Local Development Guide

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Apply SQL migrations in Supabase SQL Editor**
   Execute [`0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql) through [`0005_security_hardening.sql`](./supabase/migrations/0005_security_hardening.sql) in numeric order (all migrations are idempotent).

3. **Configure `.env.local`**
   ```bash
   cp .env.example .env.local
   ```

4. **Verify & launch**
   ```bash
   npx tsc --noEmit
   npm run lint
   npm test
   npm run build
   npm run dev
   ```
   Open `http://localhost:3000` (and verify readiness at `http://localhost:3000/api/health`).

---

## Production Deployment Checklist (Supabase + Vercel)

- [ ] **Migrations `0001`–`0005` Applied**: All 5 SQL scripts executed in Supabase SQL Editor; verify `daily_usage_quotas` & `user_milestones` are `SELECT`-only for `authenticated` and RLS is forced across all 9 tables.
- [ ] **OAuth Redirects Updated**: Production Vercel URL added to Supabase *Site URL / Redirect URLs* and Google Cloud *Authorized JavaScript origins*.
- [ ] **Vercel Environment Variables**: Set `NEXT_PUBLIC_APP_URL` (`https://<your-domain>.vercel.app`), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase Publishable key), `AI_PROVIDER=meta`, `META_BASE_URL=https://api.meta.ai/v1`, `META_API_KEY`, `AI_MODEL_FAST=muse-ember-1.1`, `AI_MODEL_SMART=muse-spark-1.3`, and `DAILY_AI_QUOTA_PER_USER=60`.
- [ ] **Post-Deploy Smoke Check**: Open `/api/health` (`status: "ok"`), test the zero-login **Live Pedagogical Preview** on `/`, press `Ctrl/Cmd + K` after signing in, and complete **Today's 10-Minute Mission** on `/dashboard`.
