import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  evaluateFoundationDrill,
  FOUNDATION_UNITS,
  getRecommendedNextUnit,
} from "@/lib/learn/curriculum";
import { inspectAndRedactSecrets } from "@/lib/ai/guardrails";
import { calculateXpAward } from "@/lib/engagement/habit-engine";

describe("v6 guided curriculum", () => {
  it("has unique slugs, sequential numbering and exactly 3 drills per unit", () => {
    const slugs = new Set(FOUNDATION_UNITS.map((u) => u.slug));
    expect(slugs.size).toBe(FOUNDATION_UNITS.length);
    FOUNDATION_UNITS.forEach((u, i) => {
      expect(u.unitNumber).toBe(i + 1);
      expect(u.drills).toHaveLength(3);
      expect(u.teach.formulaBlocks.length).toBe(3);
    });
  });

  it("keeps every drill answerable (assembly tokens contain expected tokens, choice index valid)", () => {
    for (const unit of FOUNDATION_UNITS) {
      for (const drill of unit.drills) {
        if (drill.type === "token_assembly") {
          const pool = [...drill.availableTokens];
          for (const tok of drill.expectedTokens) {
            const idx = pool.indexOf(tok);
            expect(idx, `${drill.id}: missing token ${tok}`).toBeGreaterThan(-1);
            pool.splice(idx, 1);
          }
        }
        if (drill.type === "trap_choice") {
          expect(drill.options[drill.correctIndex]).toBeTruthy();
        }
        if (drill.type === "guided_fill") {
          expect(drill.acceptedAnswers.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("evaluates the three drill types", () => {
    const unit = FOUNDATION_UNITS[0];
    if (!unit) throw new Error("no units");
    const [assembly, choice, fill] = unit.drills;
    if (assembly.type !== "token_assembly") throw new Error("shape");
    expect(
      evaluateFoundationDrill(assembly, {
        assembledTokens: assembly.expectedTokens,
      }).passed
    ).toBe(true);
    expect(
      evaluateFoundationDrill(assembly, { assembledTokens: ["I", "Today"] })
        .passed
    ).toBe(false);
    if (choice.type !== "trap_choice") throw new Error("shape");
    expect(
      evaluateFoundationDrill(choice, {
        selectedOptionIndex: choice.correctIndex,
      }).passed
    ).toBe(true);
    if (fill.type !== "guided_fill") throw new Error("shape");
    expect(
      evaluateFoundationDrill(fill, { filledText: "  I'm working on. " }).passed
    ).toBe(true);
    expect(evaluateFoundationDrill(fill, { filledText: "banana" }).passed).toBe(
      false
    );
  });

  it("recommends units sequentially for beginners", () => {
    const firstUnit = FOUNDATION_UNITS[0];
    if (!firstUnit) throw new Error("no units");
    const first = getRecommendedNextUnit(new Set(), "A1");
    expect(first?.unitNumber).toBe(1);
    const second = getRecommendedNextUnit(new Set([firstUnit.slug]), "A1");
    expect(second?.unitNumber).toBe(2);
    const all = getRecommendedNextUnit(
      new Set(FOUNDATION_UNITS.map((u) => u.slug)),
      "A1"
    );
    expect(all).toBeNull();
  });

  it("awards foundation_lesson XP within the SQL cap of 30", () => {
    expect(calculateXpAward("foundation_lesson").xpEarned).toBe(25);
    expect(
      calculateXpAward("foundation_lesson", { highAccuracy: true }).xpEarned
    ).toBe(30);
  });
});

describe("v6 launch shield", () => {
  it("redacts modern provider tokens and connection strings", () => {
    const text =
      "key sb_secret_abcdefghijklmnop1234 and postgres://admin:hunter2pass@db.example.com:5432/app";
    const res = inspectAndRedactSecrets(text);
    expect(res.hasRedactions).toBe(true);
    expect(res.sanitizedText).not.toContain("hunter2pass");
    expect(res.sanitizedText).not.toContain("sb_secret_abcdefghijklmnop1234");
  });

  it("migration 0006 locks feedback table, caps XP and adds global quota breaker", () => {
    const sql = readFileSync(
      join(
        process.cwd(),
        "supabase",
        "migrations",
        "0006_foundations_and_launch_shield.sql"
      ),
      "utf8"
    );
    expect(sql).toContain(
      "revoke all on table public.product_feedback from anon, public, authenticated;"
    );
    expect(sql).toContain("v_global_cap constant integer := 1000");
    expect(sql).toContain("function public.delete_own_account");
    expect(sql).toContain("foundation_lesson");
    expect(sql).toContain("enable row level security");
  });

  it("serves a strict CSP header", () => {
    const source = readFileSync(
      join(process.cwd(), "next.config.mjs"),
      "utf8"
    );
    expect(source).toContain("Content-Security-Policy");
    expect(source).toContain("frame-ancestors 'none'");
    expect(source).toContain("object-src 'none'");
  });
});
