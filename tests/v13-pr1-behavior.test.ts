import { beforeEach, describe, expect, it, vi } from "vitest";
import { FOUNDATION_UNITS } from "@/lib/learn/curriculum";
import { resetDrillCheckLimiterForTests } from "@/lib/learn/drill-check-limiter";
import { persistExtractedErrorsToVault } from "@/lib/srs/vault-service";

const mockGetUser = vi.fn();
const mockAdminRpc = vi.fn();
const mockRecordEngagement = vi.fn();

vi.mock("@/lib/supabase/env", () => ({
  getSupabaseEnv: () => ({
    url: "https://staging.supabase.co",
    anonKey: "test-anon-key",
    isConfigured: true,
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getUser: mockGetUser,
    },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  isSupabaseAdminConfigured: () => true,
  createSupabaseAdminClient: () => ({
    rpc: mockAdminRpc,
  }),
}));

vi.mock("@/lib/engagement/service", () => ({
  recordEngagementEvent: (...args: unknown[]) => mockRecordEngagement(...args),
}));

import { POST as checkDrillPost } from "@/app/api/learn/check-drill/route";
import { POST as completeLearnPost } from "@/app/api/learn/complete/route";

function makeJsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("PR 1 Behavioral Tests — check-drill, learn/complete & vault-service", () => {
  const sampleUnit = FOUNDATION_UNITS[0]!;
  const guidedFillDrill = sampleUnit.drills.find(
    (d) => d.type === "guided_fill"
  )!;

  beforeEach(() => {
    resetDrillCheckLimiterForTests();
    mockGetUser.mockReset();
    mockAdminRpc.mockReset();
    mockRecordEngagement.mockReset();
    mockGetUser.mockResolvedValue({
      data: { user: { id: "11111111-1111-4111-8111-111111111111" } },
    });
  });

  it("rejects empty or whitespace-only drill submissions with HTTP 400", async () => {
    for (const badSubmission of [{}, { filledText: "   " }, { assembledTokens: [] }]) {
      const res = await checkDrillPost(
        makeJsonRequest("http://localhost:3000/api/learn/check-drill", {
          unitSlug: sampleUnit.slug,
          drillId: guidedFillDrill.id,
          submission: badSubmission,
        })
      );
      expect(res.status).toBe(400);
    }
  });

  it("returns strictly { passed } on every check-drill attempt (never exposes expectedDisplay) and enforces 429 rate limit", async () => {
    const correctAnswer =
      guidedFillDrill.type === "guided_fill"
        ? guidedFillDrill.acceptedAnswers[0]!
        : "";

    // Wrong attempts 1..4 must NEVER expose expectedDisplay or explanations
    for (let i = 0; i < 4; i++) {
      const res = await checkDrillPost(
        makeJsonRequest("http://localhost:3000/api/learn/check-drill", {
          unitSlug: sampleUnit.slug,
          drillId: guidedFillDrill.id,
          submission: { filledText: `wrong attempt ${i}` },
        })
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as Record<string, unknown>;
      expect(body).toEqual({ passed: false });
      expect(body.expectedDisplay).toBeUndefined();
      expect(body.explanationEn).toBeUndefined();
      expect(body.explanationEs).toBeUndefined();
    }

    // Correct attempt also returns strictly { passed: true } without expectedDisplay
    const passRes = await checkDrillPost(
      makeJsonRequest("http://localhost:3000/api/learn/check-drill", {
        unitSlug: sampleUnit.slug,
        drillId: guidedFillDrill.id,
        submission: { filledText: correctAnswer },
      })
    );
    expect(passRes.status).toBe(200);
    const passBody = (await passRes.json()) as Record<string, unknown>;
    expect(passBody).toEqual({ passed: true });
    expect(passBody.expectedDisplay).toBeUndefined();

    // Remaining 5 checks succeed; 11th triggers abuse brake (429)
    for (let i = 0; i < 5; i++) {
      const r = await checkDrillPost(
        makeJsonRequest("http://localhost:3000/api/learn/check-drill", {
          unitSlug: sampleUnit.slug,
          drillId: guidedFillDrill.id,
          submission: { filledText: `probe ${i}` },
        })
      );
      expect(r.status).toBe(200);
    }

    const rateLimitedRes = await checkDrillPost(
      makeJsonRequest("http://localhost:3000/api/learn/check-drill", {
        unitSlug: sampleUnit.slug,
        drillId: guidedFillDrill.id,
        submission: { filledText: "probe 11" },
      })
    );
    expect(rateLimitedRes.status).toBe(429);
  });

  it("reveals drillSolutions (with expectedDisplay) ONLY from /api/learn/complete after persistence succeeds", async () => {
    mockAdminRpc.mockResolvedValue({
      data: {
        id: "22222222-2222-4222-8222-222222222222",
        user_id: "11111111-1111-4111-8111-111111111111",
        unit_slug: sampleUnit.slug,
        cefr_band: sampleUnit.cefrBand,
        drill_score: 0,
        attempts_count: 1,
      },
      error: null,
    });
    mockRecordEngagement.mockResolvedValue({ xpEarned: 25 });

    const res = await completeLearnPost(
      makeJsonRequest("http://localhost:3000/api/learn/complete", {
        unitSlug: sampleUnit.slug,
        drillSubmissions: {
          [guidedFillDrill.id]: { filledText: "wrong" },
        },
      })
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      gradedScore: number;
      drillSolutions: {
        drillId: string;
        passed: boolean;
        expectedDisplay: string;
        explanationEn: string;
      }[];
    };
    expect(mockAdminRpc).toHaveBeenCalledWith(
      "record_lesson_completion_server",
      expect.objectContaining({
        p_user_id: "11111111-1111-4111-8111-111111111111",
        p_unit_slug: sampleUnit.slug,
        p_drill_score: 0,
      })
    );
    expect(body.drillSolutions).toHaveLength(sampleUnit.drills.length);
    const fillSol = body.drillSolutions.find(
      (s) => s.drillId === guidedFillDrill.id
    );
    expect(fillSol?.passed).toBe(false);
    expect(fillSol?.expectedDisplay).toBeTruthy();
    expect(fillSol?.explanationEn).toBeTruthy();
  });

  it("ensures no client drill instruction leaks its accepted answer or exact target sentence", () => {
    for (const unit of FOUNDATION_UNITS) {
      for (const drill of unit.drills) {
        if (drill.type === "token_assembly") {
          const exactTarget = drill.expectedTokens.join(" ").toLowerCase();
          expect(
            drill.instructionEn.toLowerCase(),
            `${drill.id} instructionEn must not quote exact target sentence`
          ).not.toContain(exactTarget);
        }
        if (drill.type === "guided_fill") {
          for (const ans of drill.acceptedAnswers) {
            if (ans.length >= 4) {
              expect(
                drill.instructionEn.toLowerCase(),
                `${drill.id} instructionEn must not contain accepted answer "${ans}"`
              ).not.toContain(ans.toLowerCase());
            }
          }
        }
      }
    }
  });

  it("vault-service invokes upsert_error_vault_item_server with p_user_id and propagates RPC errors", async () => {
    const mockRpcSuccess = vi.fn().mockResolvedValue({
      data: {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        pattern_key: "false_friend_actually",
        category: "false_friend",
        original_phrase: "Actually I work on auth",
        corrected_phrase: "Currently I am working on auth",
        explanation: "Use 'currently' instead of 'actually'.",
        recurrence_count: 2,
      },
      error: null,
    });

    const saved = await persistExtractedErrorsToVault({
      adminSupabase: { rpc: mockRpcSuccess } as unknown as Parameters<
        typeof persistExtractedErrorsToVault
      >[0]["adminSupabase"],
      userId: "11111111-1111-4111-8111-111111111111",
      errors: [
        {
          patternKey: "false_friend_actually",
          category: "false_friend",
          originalPhrase: "Actually I work on auth",
          correctedPhrase: "Currently I am working on auth",
          explanation: "Use 'currently' instead of 'actually'.",
          technicalContext: "Daily Standup",
        },
      ],
      sourceSessionId: null,
      defaultContext: "Daily Standup",
    });

    expect(mockRpcSuccess).toHaveBeenCalledWith(
      "upsert_error_vault_item_server",
      expect.objectContaining({
        p_user_id: "11111111-1111-4111-8111-111111111111",
        p_pattern_key: "false_friend_actually",
      })
    );
    expect(saved).toHaveLength(1);
    expect(saved[0]?.isRecurring).toBe(true);

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const mockRpcFailure = vi.fn().mockResolvedValue({
      data: null,
      error: {
        code: "42501",
        message: "permission denied for table error_vault_items",
      },
    });

    await expect(
      persistExtractedErrorsToVault({
        adminSupabase: { rpc: mockRpcFailure } as unknown as Parameters<
          typeof persistExtractedErrorsToVault
        >[0]["adminSupabase"],
        userId: "11111111-1111-4111-8111-111111111111",
        errors: [
          {
            patternKey: "past_simple_after_didnt",
            category: "grammar",
            originalPhrase: "I didn't finished",
            correctedPhrase: "I didn't finish",
            explanation: "Use base verb after didn't.",
            technicalContext: "Daily Standup",
          },
        ],
        sourceSessionId: null,
        defaultContext: "Daily Standup",
      })
    ).rejects.toThrow("permission denied for table error_vault_items");

    consoleSpy.mockRestore();
  });
});
