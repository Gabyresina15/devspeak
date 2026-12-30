# DevSpeak — CEFR-Adaptive Technical English Platform for Software Engineers

**Live Public Beta**: https://devspeak-five.vercel.app  
**Health Check**: https://devspeak-five.vercel.app/api/health

**DevSpeak** is a production-grade, full-stack linguistic training platform purpose-built for software engineers preparing to work, collaborate, and interview in international distributed teams (CEFR **A1** through **C2**).

### Product Preview

| Public Landing & Live CEFR Preview | Guided Learning Path (A1 From Zero) |
| :---: | :---: |
| ![Landing Hero](./docs/screenshots/01-landing-hero.png) | ![Unit 1 Briefing & Trap](./docs/screenshots/06-learn-unit1-briefing.png) |
| **Interactive Block Drills (Zero AI Cost)** | **Auto-Generated Vault Micro-Lessons** |
| ![Guided Builder](./docs/screenshots/07-learn-unit1-drills.png) | ![Learn Roadmap & Vault Fixes](./docs/screenshots/05-learn-roadmap.png) |

It is engineered around two non-negotiable mandates:
1. **Real Daily Acquisition Tool (SLA-Backed)**: Combines Paul Nation's *Four Strands* and Robert DeKeyser's *Skill Acquisition Theory*—starting beginners from zero in a 16-unit **Guided Learning Path (`/learn`, `A1→C1`)**, **Blind Listening & Call Comprehension Lab (`/listening`)**, and **Dynamic Error-Vault Remediation Micro-Lessons**, transferring into live roleplays, 3-tier async rewrites, 15s shadowing + 60s speaking drills, interleaved **SM-2 Spaced Repetition**, and **Non-Compensatory 4-Skill CEFR Promotion Exams (`/exam`)**.
2. **Auditable Production Portfolio Piece**: Zero-login **Live Pedagogical Preview** on `/`, opt-in **Verifiable LinkedIn CEFR Certificates (`/verify/[token]`)**, installable **PWA (`manifest.webmanifest`)**, Linear/Vercel minimal Focus-Mode App Shell (`Ctrl/Cmd + K`), strict TypeScript (`strict: true`, zero `any`), `ENABLE + FORCE ROW LEVEL SECURITY` across all 13 PostgreSQL tables, global + per-minute AI cost protection, strict CSP headers, 1-click GDPR account deletion, private founder pulse, and Vitest test coverage.

---

## System Architecture

```mermaid
flowchart TD
    subgraph Client["Next.js 16 App Router Client (Linear/Vercel Focus Shell)"]
        UI_LAND["Landing + Zero-Login Live Pedagogical Preview (A1 / B2 / C1)"]
        UI_LEARN["Guided Learning Path (/learn): 16 A1->C1 Units + Vault Micro-Lessons"]
        UI_LISTEN["Listening & Call Comprehension Lab (/listening): Blind Audio + Dictation"]
        UI_DASH["3-Tier Dashboard: Hero Action, Metrics Strip & 10-Min Mission"]
        UI_SIM["Remote Work Simulator (Focus Mode, 3-Tier Hints, Auto-TTS)"]
        UI_ASYNC["Async Writing Lab (Slack, PRs, Tickets, Mini-RFCs)"]
        UI_SPEAK["Speaking Lab (15s Warm-Up Shadowing | 60s Oral Drill Tabs)"]
        UI_SRS["Error Vault & Category-Interleaved Active SM-2 Queue"]
        UI_EXAM["4-Skill Non-Compensatory CEFR Promotion Exam (/exam)"]
        UI_PROF["Developer Profile, Private Feedback & 1-Click Account Wipe"]
    end

    subgraph Server["Authenticated Route Handlers (Server-Only)"]
        AUTH_MW["Supabase SSR Proxy, Strict CSP & Redirect Sanitizer"]
        ZOD_IN["Shared Zod Input Validation"]
        GUARD["Security Guardrail: Secret Redaction + XML Sample Isolation"]
        QUOTA["SECURITY DEFINER Quota RPC (Global 1k/day + 8/min Burst + User Cap)"]
        MATRIX["CEFR A1-C2 Matrix + Krashen i+1 Chunking Injector"]
        STRUCT["Strict JSON Schema Runner + 35s Timeout + SafeParse Retry"]
        ENGAGE["Anti-Farming Row-Locked Engagement RPC (apply_profile_engagement)"]
    end

    subgraph AI["Decoupled 2-Tier AI Layer (lib/ai/provider.ts)"]
        FAST["Fast Tier: muse-ember-1.1 (Interactive Turns & SRS Grading)"]
        SMART["Smart Tier: muse-spark-1.3 (Placement, Reports, Async & Oral)"]
        GEMINI["Optional Fallback: Gemini 2.5 Flash"]
    end

    subgraph DB["Supabase (PostgreSQL 15+ & Auth)"]
        SUPA_AUTH["Supabase Auth (Google OAuth + GitHub OAuth + Email/Password)"]
        PG["12 PostgreSQL Tables (ENABLE + FORCE RLS + Column-Level Grants)"]
        RPC["Atomic RPCs: consume_daily_quota, upsert_error_vault_item, apply_profile_engagement, record_cefr_exam_attempt, submit_product_feedback, delete_own_account"]
    end

    UI_LEARN & UI_LISTEN & UI_DASH & UI_SIM & UI_ASYNC & UI_SPEAK & UI_SRS & UI_EXAM & UI_PROF --> AUTH_MW
    AUTH_MW --> ZOD_IN --> GUARD --> QUOTA --> MATRIX --> STRUCT --> ENGAGE
    STRUCT --> FAST & SMART
    STRUCT -. "AI_PROVIDER=google" .-> GEMINI
    AUTH_MW --> SUPA_AUTH
    QUOTA & ENGAGE --> RPC --> PG
```

---

## Database Schema, Migrations & Forced RLS (`0001`–`0010`)

All **13 PostgreSQL tables** in [`supabase/migrations/`](./supabase/migrations) enforce `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, least-privilege table/column `GRANT`s, and zero `TRUNCATE`/`REFERENCES`/`TRIGGER` privileges for `anon` or `authenticated`:

1. [`0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql): Domain enums, 7 baseline tables, indexes, triggers, atomic RPCs, and RLS policies.
2. [`0002_fix_grants_and_rls.sql`](./supabase/migrations/0002_fix_grants_and_rls.sql): Idempotent least-privilege `GRANT`/`REVOKE` enforcement and profile backfill.
3. [`0003_oauth_profile_trigger.sql`](./supabase/migrations/0003_oauth_profile_trigger.sql): OAuth `display_name` resolution (`display_name -> full_name -> name -> user_name -> email prefix`).
4. [`0004_engagement_and_learning_science.sql`](./supabase/migrations/0004_engagement_and_learning_science.sql): `saved_chunks` (`i+1` Work Chunks), `user_milestones`, weekly XP, and automatic weekly `Streak Freeze`.
5. [`0005_security_hardening.sql`](./supabase/migrations/0005_security_hardening.sql): Column-level `profiles` privileges, read-only `daily_usage_quotas` & `user_milestones`, cross-entity parent-ownership RLS checks, and `SECURITY DEFINER` RPCs.
6. [`0006_foundations_and_launch_shield.sql`](./supabase/migrations/0006_foundations_and_launch_shield.sql):
   - `lesson_completions` for `/learn` unit mastery tracking.
   - `product_feedback` (zero table grants for users; write-only via rate-limited `submit_product_feedback` RPC).
   - **Global Daily AI Circuit Breaker (1,000 req/day)** + **Per-User 60s Burst Limiter (8 req/min)** inside `consume_daily_quota`.
   - **Anti-Farming Engagement RPC**: 4-second cooldown, SQL-enforced per-action XP ceilings, and recent DB proof verification for high-XP completions.
   - **GDPR Self-Service Account Wipe (`delete_own_account`)**: atomic cascade delete of `auth.users` and all user rows without storing `service_role` keys in Vercel.
7. [`0007_revoke_excess_table_privileges.sql`](./supabase/migrations/0007_revoke_excess_table_privileges.sql): Strips Supabase default `TRUNCATE`, `REFERENCES`, and `TRIGGER` privileges across all tables.
8. [`0008_cefr_promotion_exams.sql`](./supabase/migrations/0008_cefr_promotion_exams.sql): Read-only `cefr_exam_attempts` table + `record_cefr_exam_attempt` `SECURITY DEFINER` RPC enforcing +1 CEFR step progression, longitudinal anti-cramming Mastery Gates (≥ 5 distinct practice days), 48-hour failure cooldown, non-compensatory 4-skill floors (`overall ≥ 75`, `reading ≥ 70`, `listening/writing/speaking ≥ 65`), and atomic profile promotion.
9. [`0009_cognitive_accelerator.sql`](./supabase/migrations/0009_cognitive_accelerator.sql): FSRS-4.5 DSR memory state (`fsrs_stability`, `fsrs_difficulty`) + Metcalfe `hypercorrection_count` & `confidence_level` telemetry, active FSRS scheduling on `saved_chunks`, and Gollwitzer `If → Then` habit triggers (`study_trigger_if`, `study_trigger_then`) with column-level `profiles` privileges.
10. [`0010_real_work_certificates_and_founder.sql`](./supabase/migrations/0010_real_work_certificates_and_founder.sql): Opt-in verifiable public CEFR credentials (`toggle_exam_certificate_sharing`, `get_public_verified_certificate`) for LinkedIn sharing without exposing private rows/emails, plus locked `app_founders` table and `get_founder_dashboard_pulse()` RPC.

---

## Pedagogical Engine (CEFR A1–C2 + SLA Four Strands)

| Stage / Band | Mechanics Implemented |
| :--- | :--- |
| **1. Guided Learning Path (`/learn`)** | 16 progressive units (`A1` from zero → `C1` Staff RFCs & BLUF) opening with a **10s Cognitive Pretest (*Productive Failure*)** → Explicit Rule & Hispanic Trap → Slow-Audio Dialogue → 3 Interactive Zero-AI-Cost Drills → Live Transfer. |
| **2. Blind Listening & Connected Speech (`/listening`)** | 6 multi-speaker engineering calls (`A1→C1`) + **8-clip Connected Speech & Reduced Forms Decoder** (`"Didja"`, `"gonna hafta"`, `"shoulda"`, `"outta"`, `"wouldn't've"`) training rapid bottom-up lexical segmentation. |
| **3. Dynamic Vault Remediation** | Automatically synthesizes targeted 3-drill micro-lessons directly from a learner's highest-recurrence unmastered `error_vault_items`, plus track-specific vocabulary tailored to their `dev_role`. |
| **4. Pushed Output, Self-Repair & 4/3/2 Sprint** | Remote Work Simulator, 3-tier Async Writing Lab, **20s Immediate Self-Repair (*Hide & Repair* Modified Output)**, and Paul Nation's **`90s → 60s → 45s` Oral Automatization Sprint**. |
| **5. FSRS-4.5 + Hypercorrection & Habit Loop** | Power-law FSRS (90% target retention), metacognitive confidence calibration (`Guess / Unsure / Confident`), intra-session lapse re-queuing, active `i+1` Work Chunk recall, **2-Minute Rescue Mode**, and Gollwitzer `If → Then` anchors. |
| **6. Non-Compensatory Promotion Exams (`/exam`)** | Council of Europe CEFR (2020) & EF SET 0–100 aligned 4-skill certification exams (`A1→A2` through `C1→C2`) gated behind 5 longitudinal Mastery Gates (min 5 distinct practice days) with zero hints, max 2 audio plays, 4-skill floor enforcement, and 48h reinforcement cooldowns. |

---

## Security & Cost-Control Highlights

- **Zero Client LLM Calls**: All AI routes require `supabase.auth.getUser()` and pass `consume_daily_quota` (global 1,000/day cap + 8/min burst cap + per-user daily cap).
- **Pre-Flight Secret Redaction (`lib/ai/guardrails.ts`)**: Scrubs OpenAI/Anthropic `sk-`, GitHub PATs, AWS `AKIA`, Supabase `sb_secret_`/`sbp_`, Meta `LLM_`, Vercel `vcp_`, Slack webhooks, JWTs, PEM private keys, `.env` secrets, and `postgres://` / `mongodb://` connection strings before any text reaches an LLM or feedback log.
- **Strict HTTP Headers (`next.config.mjs`)**: `Content-Security-Policy` (`frame-ancestors 'none'`, `object-src 'none'`, locked `connect-src`), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Opener-Policy: same-origin`, and `Permissions-Policy`.
- **Observability**: Vercel Web Analytics + secret-free `GET /api/health` readiness endpoint.

---

## Local Development

```bash
npm install
cp .env.example .env.local
# Apply supabase/migrations/0001..0010 in Supabase SQL Editor
npx tsc --noEmit
npm run lint
npm test
npm run build
npm run dev
```

Open `http://localhost:3000` (health check at `http://localhost:3000/api/health`).
