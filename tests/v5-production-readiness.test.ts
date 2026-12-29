import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { PreferencesPatchSchema } from "@/app/api/profile/preferences/route";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

describe("v5 production readiness, health endpoint & SQL hardening", () => {
  it("returns secret-free health readiness diagnostics with Cache-Control: no-store", async () => {
    vi.stubEnv("META_API_KEY", "sk-super-secret-do-not-leak-999999");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "sb_publishable_test_key_12345");

    try {
      const response = await getHealth();
      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe("no-store");

      const rawText = await response.text();
      expect(rawText).not.toContain("sk-super-secret-do-not-leak-999999");
      expect(rawText).not.toContain("sb_publishable_test_key_12345");

      const body = JSON.parse(rawText) as {
        status: string;
        service: string;
        checks: {
          supabaseConfigured: boolean;
          aiConfigured: boolean;
          aiProvider: string;
          models: { fast: string; smart: string };
          dailyQuotaPerUser: number;
        };
      };

      expect(body.status).toBe("ok");
      expect(body.service).toBe("devspeak");
      expect(body.checks.supabaseConfigured).toBe(true);
      expect(body.checks.aiConfigured).toBe(true);
      expect(body.checks.models.fast).toBeTruthy();
      expect(body.checks.models.smart).toBeTruthy();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("generates public sitemap and robots rules disallowing authenticated & API paths", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://devspeak.vercel.app");

    try {
      const robotsConfig = robots();
      expect(robotsConfig.sitemap).toBe("https://devspeak.vercel.app/sitemap.xml");

      const rules = Array.isArray(robotsConfig.rules)
        ? robotsConfig.rules[0]
        : robotsConfig.rules;
      expect(rules?.disallow).toContain("/api/");
      expect(rules?.disallow).toContain("/dashboard");
      expect(rules?.disallow).toContain("/vault");

      const entries = sitemap();
      const urls = entries.map((e) => e.url);
      expect(urls).toContain("https://devspeak.vercel.app");
      expect(urls).toContain("https://devspeak.vercel.app/login");
      expect(urls).toContain("https://devspeak.vercel.app/signup");
      expect(urls).not.toContain("https://devspeak.vercel.app/dashboard");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("validates weeklyXpGoal bounds in PreferencesPatchSchema", () => {
    expect(
      PreferencesPatchSchema.safeParse({
        displayName: "Gabriel",
        weeklyXpGoal: 250,
        ttsSpeed: 0.85,
      }).success
    ).toBe(true);

    expect(
      PreferencesPatchSchema.safeParse({
        weeklyXpGoal: 10,
      }).success
    ).toBe(false);

    expect(
      PreferencesPatchSchema.safeParse({
        weeklyXpGoal: 99999,
      }).success
    ).toBe(false);
  });

  it("enforces least-privilege grants, SECURITY DEFINER RPCs, and cross-entity RLS in 0005_security_hardening.sql", () => {
    const migrationPath = join(
      process.cwd(),
      "supabase",
      "migrations",
      "0005_security_hardening.sql"
    );
    const sql = readFileSync(migrationPath, "utf8");

    // 1. Quotas & milestones locked down to SELECT-only for authenticated
    expect(sql).toContain(
      "revoke all on table public.daily_usage_quotas from anon, public, authenticated;"
    );
    expect(sql).toContain(
      "grant select on table public.daily_usage_quotas to authenticated;"
    );
    expect(sql).toContain(
      "revoke all on table public.user_milestones from anon, public, authenticated;"
    );
    expect(sql).toContain(
      "grant select on table public.user_milestones to authenticated;"
    );

    // 2. Column-level UPDATE grant on profiles (excludes total_xp, current_streak, etc.)
    expect(sql).toContain("grant update (");
    expect(sql).not.toMatch(/grant update \([\s\S]*?total_xp[\s\S]*?\) on table public\.profiles/);
    expect(sql).not.toMatch(/grant update \([\s\S]*?current_streak[\s\S]*?\) on table public\.profiles/);

    // 3. Hardened SECURITY DEFINER RPCs with fixed search_path
    expect(sql).toContain("function public.consume_daily_quota(");
    expect(sql).toContain("function public.apply_profile_engagement(");
    expect(sql).toContain("security definer");
    expect(sql).toContain("set search_path = public");

    // 4. Cross-entity parent ownership checks in RLS policies
    expect(sql).toContain('create policy "session_turns_insert_own"');
    expect(sql).toContain('create policy "srs_review_logs_insert_own"');
    expect(sql).toContain('create policy "error_vault_items_insert_own"');
  });
});
