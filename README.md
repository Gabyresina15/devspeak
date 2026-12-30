# DevSpeak — CEFR-Adaptive Technical English Platform for Software Engineers

**Live Production App**: https://devspeak-five.vercel.app  
**Health Check**: https://devspeak-five.vercel.app/api/health  
**PWA Manifest**: https://devspeak-five.vercel.app/manifest.webmanifest

**Next.js 16 (App Router) • TypeScript (`strict: true`, zero `any`) • Tailwind CSS + shadcn/ui • Supabase PostgreSQL (`ENABLE + FORCE RLS` on 15 tables) • Vercel AI SDK (Dual-Tier Meta Muse + Gemini Fallback) • FSRS-4.5 • Multi-Tenant B2B Teams • 72 Vitest Tests**

**DevSpeak** is a full-stack linguistic acquisition platform engineered specifically for software developers preparing to collaborate, write, speak, and interview in international remote teams (CEFR **A1** through **C2**).

### Product Preview

| Public Landing & Zero-Login CEFR Preview | Guided Learning Path (A1 From Zero) |
| :---: | :---: |
| ![Landing Hero](./docs/screenshots/01-landing-hero.png) | ![Unit 1 Briefing & Trap](./docs/screenshots/06-learn-unit1-briefing.png) |
| **Interactive Block Drills (Zero AI Cost)** | **Auto-Generated Vault Micro-Lessons** |
| ![Guided Builder](./docs/screenshots/07-learn-unit1-drills.png) | ![Learn Roadmap & Vault Fixes](./docs/screenshots/05-learn-roadmap.png) |

It is engineered around two non-negotiable mandates:
1. **Real Daily Acquisition Engine (Evidence-Based SLA + Invisible UX)**: Every module implements peer-reviewed Second Language Acquisition (SLA) and cognitive memory mechanisms under the hood—while keeping the learner interface calm, jargon-free, grouped into 3 clear navigation tiers, capped at bite-sized 5-card review rounds, and bilingual in Spanish for `A1–A2` beginners.
2. **Auditable Production Portfolio & B2B SaaS Architecture**: Zero-login **Live Pedagogical Preview** on `/`, **Real-Work & Real-Interview Briefings** (paste `git log`, PR diffs, or target Job Descriptions), **DevSpeak for Teams (`/team`)** multi-tenant CTO/HR reporting with CSV/PDF export, opt-in **Verified LinkedIn CEFR Certificates (`/verify/[token]`)**, installable **PWA**, strict TypeScript (`strict: true`, zero `any`), `ENABLE + FORCE ROW LEVEL SECURITY` across all **15 PostgreSQL tables** with zero `service_role` keys in Vercel, 3-layer AI cost protection, strict CSP headers, 1-click GDPR account deletion, private founder pulse (`/founder`), and **72 automated unit & security tests**.

---

## System Architecture

```mermaid
flowchart TD
    subgraph Client["Next.js 16 App Router + Installable PWA (3-Tier Calm Navigation)"]
        UI_PUB["Public Surface: Landing Preview (A1/B2/C1) & LinkedIn Verify (/verify/[token])"]
        UI_PATH["Your Path: Single-Action Today (/dashboard), 16-Unit Learn (/learn), 5-Card FSRS Review (/vault)"]
        UI_LABS["Practice Labs: Real-Work Simulator, Blind Listening + Connected Speech, Async Lab, Speaking 90-60-45s"]
        UI_CERT["Certification & B2B: 4-Skill Exam (/exam), Teams CTO/HR Reports (/team), Profile (/profile), Founder (/founder)"]
    end

    subgraph Server["Authenticated Route Handlers & SSR Proxy (Server-Only)"]
        AUTH_MW["Supabase SSR Proxy, Strict CSP & Redirect Sanitizer"]
        ZOD_IN["Shared Zod Validation (Client + Server + LLM Contracts)"]
        GUARD["Security Guardrail: Pre-Flight Secret Redaction + XML Sample Isolation"]
        QUOTA["SECURITY DEFINER Quota RPC (Global 1k/day + 8/min Burst + User Cap)"]
        MATRIX["CEFR A1-C2 Matrix + Krashen i+1 Work Chunk Injector"]
        STRUCT["Strict JSON Schema Runner (Zero .optional()) + 35s Timeout + SafeParse Retry"]
        FSRS["FSRS-4.5 DSR Scheduler + Metcalfe Hypercorrection + Anti-Farming RPC"]
    end

    subgraph AI["Decoupled 2-Tier AI Layer (src/lib/ai/provider.ts)"]
        FAST["Fast Tier: muse-ember-1.1 (Interactive Turns, Hints & SRS Grading)"]
        SMART["Smart Tier: muse-spark-1.3 (Placement, Reports, Async 3-Tier, Oral & Exam Rubric)"]
        GEMINI["Optional Fallback: Gemini 2.5 Flash (AI_PROVIDER=google)"]
    end

    subgraph DB["Supabase (PostgreSQL 15+ & Auth)"]
        SUPA_AUTH["Supabase Auth (Google OAuth + GitHub OAuth + Email/Password)"]
        PG["15 PostgreSQL Tables (ENABLE + FORCE RLS + Column-Level Privileges)"]
        RPC["SECURITY DEFINER RPCs: consume_daily_quota, apply_profile_engagement, record_cefr_exam_attempt, toggle_exam_certificate_sharing, get_public_verified_certificate, get_founder_dashboard_pulse, submit_product_feedback, delete_own_account"]
    end

    UI_PATH & UI_LABS & UI_CERT --> AUTH_MW
    UI_PUB --> AUTH_MW
    AUTH_MW --> ZOD_IN --> GUARD --> QUOTA --> MATRIX --> STRUCT --> FSRS
    STRUCT --> FAST & SMART
    STRUCT -. "AI_PROVIDER=google" .-> GEMINI
    AUTH_MW --> SUPA_AUTH
    QUOTA & FSRS --> RPC --> PG
```

---

## Learning Science & Psychometric Foundations

DevSpeak applies empirical research from SLA, cognitive psychology, and behavioral science **invisibly under the hood** (keeping UI copy plain and low-anxiety):

| Scientific Principle & Literature | Problem Solved | Concrete Engineering Implementation |
| :--- | :--- | :--- |
| **FSRS-4.5 Power-Law Memory Model** ($R(t, S) = (1 + \frac{19}{81}\frac{t}{S})^{-0.5}$) | Replaces 1987 SM-2 heuristics & "Ease Hell"; cuts daily review load ~20–30% at 90% target retention. | [`src/lib/srs/fsrs.ts`](src/lib/srs/fsrs.ts), [`src/app/api/srs/review/route.ts`](src/app/api/srs/review/route.ts), [`0009_cognitive_accelerator.sql`](supabase/migrations/0009_cognitive_accelerator.sql) |
| **Confidence-Based Assessment & Hypercorrection Effect** (Metcalfe) | Prevents lucky guesses from inflating intervals and exploits high-confidence error surprises (e.g., Hispanic *false friends*) via immediate intra-session re-queuing. | [`src/lib/srs/fsrs.ts`](src/lib/srs/fsrs.ts), [`src/components/srs/vault-workspace.tsx`](src/components/srs/vault-workspace.tsx) |
| **Modified Output & Immediate Uptake** (Swain, 1995; Lyster & Ranta, 1997) | Fixes passive reading of AI corrections by hiding the rewrite for 20s and verifying active syntactic reproduction from memory (0 AI tokens). | [`src/components/pedagogy/active-self-repair-card.tsx`](src/components/pedagogy/active-self-repair-card.tsx) |
| **Pretesting Effect / Productive Failure** (Roediger & Karpicke; Kapur) | 10-second try-first check before revealing Stage 1 grammar rules across all 16 units to prime selective attention. | [`src/lib/learn/curriculum.ts`](src/lib/learn/curriculum.ts), [`src/components/learn/learn-workspace.tsx`](src/components/learn/learn-workspace.tsx) |
| **Bottom-Up Connected Speech Decoding** (L2 Phonology & Lexical Segmentation) | Solves the "Eyes vs. Ears" mismatch in live native meetings (`"Didja"`, `"gonna hafta"`, `"shoulda"`, `"outta"`, `"wouldn't've"`). | [`src/lib/listening/clips.ts`](src/lib/listening/clips.ts), [`src/components/listening/listening-workspace.tsx`](src/components/listening/listening-workspace.tsx) |
| **4/3/2 Oral Fluency Automatization** (Paul Nation, 1989; DeKeyser) | Compresses the exact same technical explanation across `90s → 60s → 45s` rounds while measuring WPM gain and filler-word drop. | [`src/lib/speaking/fluency-sprint.ts`](src/lib/speaking/fluency-sprint.ts), [`src/components/speaking/speaking-workspace.tsx`](src/components/speaking/speaking-workspace.tsx) |
| **Transfer-Appropriate Processing** (Morris, Bransford & Franks) | Lets developers paste real `git log` commits, PR summaries, or target Job Descriptions to rehearse tomorrow's actual standup or interview. | [`src/app/api/simulator/start/route.ts`](src/app/api/simulator/start/route.ts), [`src/components/simulator/simulator-workspace.tsx`](src/components/simulator/simulator-workspace.tsx) |
| **Non-Compensatory CEFR Certification** (Council of Europe 2020 & EF SET 0–100) | Blocks 1-day cramming via 5 longitudinal Mastery Gates (≥ 5 distinct practice days), 4 independent skill floors (`Overall ≥ 75`, `R ≥ 70`, `L/W/S ≥ 65`), and a 48h failure cooldown enforced in SQL. | [`src/lib/exam/cefr-exam.ts`](src/lib/exam/cefr-exam.ts), [`0008_cefr_promotion_exams.sql`](supabase/migrations/0008_cefr_promotion_exams.sql) |
| **Tiny Habits + Implementation Intentions** (BJ Fogg; Gollwitzer, $d = 0.65$) | 5-card bite-sized review batches, 2-Minute Rescue Mode on heavy workdays, Weekly Streak Freeze, and customizable `IF → THEN` daily habit anchors. | [`src/lib/dashboard/progression.ts`](src/lib/dashboard/progression.ts), [`src/lib/engagement/habit-engine.ts`](src/lib/engagement/habit-engine.ts) |

---

## Key Architectural Decisions & Trade-Offs (ADRs)

1. **Zero `service_role` Key in Vercel Serverless**: Instead of holding an unrestricted admin key in Next.js env vars, every privileged mutation (quota tracking, XP/streak anti-farming, atomic CEFR exam promotion, GDPR account deletion, opt-in public certificate sharing, and founder telemetry) runs through narrow, row-locked `SECURITY DEFINER` PostgreSQL RPCs (`set search_path = public`) backed by `ENABLE + FORCE ROW LEVEL SECURITY` and column-level `profiles` privileges.
2. **Dual-Tier AI Routing + Strict JSON Schema Compatibility**: High-frequency interactive turns route to `muse-ember-1.1` (`AI_MODEL_FAST`), while high-stakes rubrics (Placement, Session Reports, 3-Tier Async Lab, Speaking, and Promotion Exams) route to `muse-spark-1.3` (`AI_MODEL_SMART`). All LLM Zod schemas in [`src/lib/validations/ai.ts`](src/lib/validations/ai.ts) forbid `.optional()` (using explicit `.nullable()`) to satisfy OpenAI/Meta `strict: true` schemas, wrapped with a 35s abort timeout and JSON-extraction fallback retry.
3. **Semantic Error Deduplication (`pattern_key`)**: Rather than deduplicating literal user sentences, errors are keyed by `sha256(category + "::" + normalize(pattern_key))` (e.g., `false_friend_actually`, `preposition_depend_on`), incrementing `recurrence_count` across completely different contexts and auto-synthesizing targeted remediation micro-lessons in `/learn`.
4. **3-Layer AI Cost & Abuse Shield**: Free public traffic cannot drain API credits because `/learn` drills, `/listening` calls, Connected Speech decoding, 20s Self-Repair, and 90/60/45s Fluency Sprints use **0 AI tokens**, while AI endpoints enforce a PostgreSQL-atomic **1,000 req/day global circuit breaker**, **8 req/min burst limiter**, and per-user daily cap.
5. **Pre-Flight Secret Redaction & Prompt-Injection Isolation**: [`src/lib/ai/guardrails.ts`](src/lib/ai/guardrails.ts) scrubs OpenAI/Anthropic `sk-`, Stripe `sk_live_`/`rk_live_`/`whsec_`, GitHub PATs, AWS `AKIA`, Supabase `sb_secret_`/`sbp_`, Meta `LLM_`, Vercel `vcp_`, Slack webhooks, JWTs, PEM keys, `*_SECRET_KEY` `.env` assignments, and database connection strings before any user text reaches an LLM or database log, and isolates untrusted samples inside `<user_linguistic_sample>` delimiters.

---

## Database Schema & Migrations (`0001`–`0011`)

All **15 PostgreSQL tables** in [`supabase/migrations/`](./supabase/migrations) enforce `ENABLE + FORCE ROW LEVEL SECURITY`, least-privilege table/column `GRANT`s, and zero `TRUNCATE`/`REFERENCES`/`TRIGGER` privileges for `anon` or `authenticated`:

1. [`0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql): Domain enums, 7 core tables, indexes, triggers, atomic RPCs, and baseline RLS.
2. [`0002_fix_grants_and_rls.sql`](./supabase/migrations/0002_fix_grants_and_rls.sql): Idempotent least-privilege `GRANT`/`REVOKE` enforcement and profile backfill.
3. [`0003_oauth_profile_trigger.sql`](./supabase/migrations/0003_oauth_profile_trigger.sql): OAuth `display_name` fallback (`display_name → full_name → name → user_name → email prefix`).
4. [`0004_engagement_and_learning_science.sql`](./supabase/migrations/0004_engagement_and_learning_science.sql): `saved_chunks`, `user_milestones`, weekly XP, and automatic weekly Streak Freeze.
5. [`0005_security_hardening.sql`](./supabase/migrations/0005_security_hardening.sql): Column-level `profiles` privileges, read-only `daily_usage_quotas` & `user_milestones`, cross-entity parent-ownership RLS, and atomic `apply_profile_engagement`.
6. [`0006_foundations_and_launch_shield.sql`](./supabase/migrations/0006_foundations_and_launch_shield.sql): `lesson_completions`, write-only `product_feedback`, global 1k/day + 8/min burst quota shield, anti-farming DB proof, and `delete_own_account` GDPR wipe.
7. [`0007_revoke_excess_table_privileges.sql`](./supabase/migrations/0007_revoke_excess_table_privileges.sql): Strips Supabase default `TRUNCATE`/`REFERENCES`/`TRIGGER` table grants.
8. [`0008_cefr_promotion_exams.sql`](./supabase/migrations/0008_cefr_promotion_exams.sql): Read-only `cefr_exam_attempts` + `record_cefr_exam_attempt` enforcing SQL-level 5-day longitudinal gates, non-compensatory floors, 48h cooldown, and atomic level promotion.
9. [`0009_cognitive_accelerator.sql`](./supabase/migrations/0009_cognitive_accelerator.sql): FSRS-4.5 DSR state (`fsrs_stability`, `fsrs_difficulty`), confidence/hypercorrection logs, active `saved_chunks` SRS scheduling, and Gollwitzer `If → Then` columns with preserved column-level grants.
10. [`0010_real_work_certificates_and_founder.sql`](./supabase/migrations/0010_real_work_certificates_and_founder.sql): Opt-in verifiable public CEFR certificates (`toggle_exam_certificate_sharing`, `get_public_verified_certificate`) and locked `app_founders` + `get_founder_dashboard_pulse()`.
11. [`0011_b2b_organizations_and_teams.sql`](./supabase/migrations/0011_b2b_organizations_and_teams.sql): Multi-tenant B2B `organizations` & `organization_members` (`ENABLE + FORCE RLS`, zero-recursion SELECT policies, zero direct write grants) + 5 `SECURITY DEFINER` RPCs for seat-limited invites and privacy-preserving CTO/HR team reports (zero raw transcript or email exposure).

---

## Automated Test Coverage (`12 Suites • 72 Tests`)

Run `npm test` (Vitest) to verify all critical domain, psychometric, and security invariants:
- **Memory & Pedagogy**: `srs-scheduler.test.ts` (SM-2 compat), `v3-engagement-and-learning.test.ts` (Streak Freeze, category interleaving, XP, Shadowing), `v6-learn-and-launch-shield.test.ts` (curriculum drills & remediation), `v7-listening-and-curriculum.test.ts` (16 units + dictation), `v8-cefr-promotion-exam.test.ts` (5 blueprints, 5 longitudinal gates, non-compensatory floors), `v9-cognitive-accelerator.test.ts` (FSRS-4.5 90% curve, Hypercorrection, Self-Repair, Pretests, Connected Speech, 4/3/2 Sprint, 2-Min Rescue, Can-Do matrix).
- **Security & Production Contracts**: `phase1-foundation.test.ts`, `cefr-and-schemas.test.ts` (secret redaction + strict zero-`.optional()` LLM schemas), `v2-progression-and-auth.test.ts` (redirect sanitization), `v5-production-readiness.test.ts`, and `v10-real-work-certs-pwa-founder.test.ts` (Stripe/env redaction, PWA manifest, public `/verify/` vs locked `/founder`, and `0010` SQL RLS assertions).

---

## Environment Configuration, OAuth & Deployment

Copy [`.env.example`](./.env.example) to `.env.local`:

| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical origin (`http://localhost:3000` locally, production Vercel URL in prod). |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase Publishable / Anon key (safe for SSR + browser; RLS enforces all isolation). |
| `AI_PROVIDER` | Yes | `meta` (default) or `google`. |
| `META_BASE_URL` / `META_API_KEY` | If `meta` | Meta Model API (`https://api.meta.ai/v1`) secret key (mark as **Sensitive** in Vercel). |
| `AI_MODEL_FAST` / `AI_MODEL_SMART` | Optional | Defaults to `muse-ember-1.1` / `muse-spark-1.3`. |
| `GOOGLE_GENERATIVE_AI_API_KEY` | If `google` | Optional Gemini 2.5 Flash fallback provider. |
| `SPEECH_API_KEY` | Optional | Leave empty to use zero-cost Browser Web Speech API with automatic text fallback. |
| `DAILY_AI_QUOTA_PER_USER` | Optional | Per-user daily AI request cap (default `60`). |

### Google & GitHub OAuth Setup (Supabase)
1. **Supabase → Authentication → URL Configuration**: Set **Site URL** to your production domain (`https://your-app.vercel.app`) and add Redirect URLs: `http://localhost:3000/auth/callback` and `https://your-app.vercel.app/auth/callback`.
2. **Google Cloud Console / GitHub OAuth App**: Set Authorized Redirect / Callback URL to `https://<your-project-ref>.supabase.co/auth/v1/callback`, then paste Client ID + Client Secret into **Supabase → Authentication → Providers**.

### Local Development & Verification

```bash
npm install
cp .env.example .env.local
# Apply supabase/migrations/0001..0011 in Supabase SQL Editor
npx tsc --noEmit
npm run lint
npm test
npm run build
npm run dev
```

Open `http://localhost:3000` (health readiness at `http://localhost:3000/api/health`).
