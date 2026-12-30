import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SimulatorStartSchema } from "@/lib/validations/practice";
import { inspectAndRedactSecrets } from "@/lib/ai/guardrails";
import manifest from "@/app/manifest";
import robots from "@/app/robots";

describe("v10 — Real-Work Simulator, Verified LinkedIn Certificates, PWA & Founder Pulse", () => {
  it("validates custom Real-Work / Job Description context and scrubs accidental secrets", () => {
    const mockKey = ["sk", "test", "mockRedactionCheck9876543210"].join("_");
    const valid = SimulatorStartSchema.safeParse({
      scenarioId: "daily-standup",
      customContext: `Yesterday: fix(checkout) idempotency guard. Blocker: waiting on staging STRIPE_SECRET_KEY=${mockKey}`,
    });
    expect(valid.success).toBe(true);

    const scrubbed = inspectAndRedactSecrets(valid.data?.customContext ?? "");
    expect(scrubbed.hasRedactions).toBe(true);
    expect(scrubbed.sanitizedText).not.toContain("mockRedactionCheck9876543210");

    const tooLong = SimulatorStartSchema.safeParse({
      scenarioId: "daily-standup",
      customContext: "x".repeat(2500),
    });
    expect(tooLong.success).toBe(false);
  });

  it("generates an installable standalone dark-mode PWA manifest with shortcuts", () => {
    const pwa = manifest();
    expect(pwa.short_name).toBe("DevSpeak");
    expect(pwa.display).toBe("standalone");
    expect(pwa.start_url).toBe("/dashboard");
    expect(pwa.theme_color).toBe("#09090b");
    expect(pwa.icons?.[0]?.src).toBe("/icon.svg");
    expect(pwa.shortcuts).toHaveLength(3);
  });

  it("exposes /verify/ publicly for LinkedIn recruiters while disallowing /founder in robots & auth proxy", () => {
    const rb = robots();
    const firstRule = Array.isArray(rb.rules) ? rb.rules[0] : rb.rules;
    expect(firstRule?.allow).toContain("/verify/");
    expect(firstRule?.disallow).toContain("/founder");

    const mwSource = fs.readFileSync(
      path.join(process.cwd(), "src/lib/supabase/middleware.ts"),
      "utf8"
    );
    expect(mwSource).toContain('pathname.startsWith("/verify/")');
    expect(mwSource).toContain('"/manifest.webmanifest"');
  });

  it("enforces FORCE RLS, opt-in passed-only certificate sharing, and founder-only pulse in 0010 SQL", () => {
    const sql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/0010_real_work_certificates_and_founder.sql"
      ),
      "utf8"
    );

    expect(sql).toContain(
      "alter table public.app_founders enable row level security;"
    );
    expect(sql).toContain(
      "alter table public.app_founders force row level security;"
    );
    expect(sql).toContain(
      "revoke all on table public.app_founders from anon, public, authenticated;"
    );
    expect(sql).toContain(
      "grant select on table public.app_founders to authenticated;"
    );
    expect(sql).toContain("and a.passed = true");
    expect(sql).toContain("and a.is_public_shared = true");
    expect(sql).toContain("Forbidden: founder privileges required");
    expect(sql).not.toContain("p.email");
  });
});
