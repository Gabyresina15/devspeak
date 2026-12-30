import { beforeEach, describe, expect, it, vi } from "vitest";
import { FOUNDATION_UNITS } from "@/lib/learn/curriculum";
import { resetDrillCheckLimiterForTests } from "@/lib/learn/drill-check-limiter";
import { persistExtractedErrorsToVault } from "@/lib/srs/vault-service";

const mockGetUser = vi.fn();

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

import { POST as checkDrillPost } from "@/app/api/learn/check-drill/route";

function makeJsonRequest(body: unknown): Request {
  return new Request("http://localhost:3000/api/learn/check-drill", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("PR 1 Behavioral Tests — /api/learn/check-drill & vault-service", () => {
  const sampleUnit = FOUNDATION_UNITS[0]!;
  const guidedFillDrill = sampleUnit.drills.find((d) => d.type === "guided_fill")!;

  beforeEach(() => {
    resetDrillCheckLimiterForTests();
    mockGetUser.mockReset();
    mockGetUser.mockResolvedValue({
      data: { user: { id: "11111111-1111-4111-8111-111111111111" } },
    });
  });

  it("rejects empty or whitespace-only drill submissions with HTTP 400", async () => {
    const resEmpty = await checkDrillPost(
      makeJsonRequest({
        unitSlug: sampleUnit.slug,
        drillId: guidedFillDrill.id,
        submission: {},
      })
    );
    expect(resEmpty.status).toBe(400);

    const resSpaces = await checkDrillPost(
      makeJsonRequest({
        unitSlug: sampleUnit.slug,
        drillId: guidedFillDrill.id,
        submission: { filledText: "   " },
      })
    );
    expect(resSpaces.status).toBe(400);

    const resEmptyTokens = await checkDrillPost(
      makeJsonRequest({
        unitSlug: sampleUnit.slug,
        drillId: guidedFillDrill.id,
        submission: { assembledTokens: [] },
      })
    );
    expect(resEmptyTokens.status).toBe(400);
  });

  it("does NOT leak expectedDisplay or explanations on early wrong attempts, reveals on final attempt or pass", async () => {
    // Attempt 1 (wrong): must NOT expose expectedDisplay or explanations
    const res1 = await checkDrillPost(
      makeJsonRequest({
        unitSlug: sampleUnit.slug,
        drillId: guidedFillDrill.id,
        submission: { filledText: "definitely wrong answer" },
      })
    );
    expect(res1.status).toBe(200);
    const body1 = (await res1.json()) as Record<string, unknown>;
    expect(body1.passed).toBe(false);
    expect(body1.attemptNumber).toBe(1);
    expect(body1.expectedDisplay).toBeUndefined();
    expect(body1.explanationEn).toBeUndefined();
    expect(body1.explanationEs).toBeUndefined();

    // Attempt 2 (wrong): still must NOT expose expectedDisplay
    const res2 = await checkDrillPost(
      makeJsonRequest({
        unitSlug: sampleUnit.slug,
        drillId: guidedFillDrill.id,
        submission: { filledText: "still wrong" },
      })
    );
    expect(res2.status).toBe(200);
    const body2 = (await res2.json()) as Record<string, unknown>;
    expect(body2.passed).toBe(false);
    expect(body2.attemptNumber).toBe(2);
    expect(body2.expectedDisplay).toBeUndefined();

    // Attempt 3 (final wrong attempt): reveals expectedDisplay & explanation
    const res3 = await checkDrillPost(
      makeJsonRequest({
        unitSlug: sampleUnit.slug,
        drillId: guidedFillDrill.id,
        submission: { filledText: "third wrong attempt" },
      })
    );
    expect(res3.status).toBe(200);
    const body3 = (await res3.json()) as Record<string, unknown>;
    expect(body3.passed).toBe(false);
    expect(body3.attemptNumber).toBe(3);
    expect(typeof body3.expectedDisplay).toBe("string");
    expect(typeof body3.explanationEn).toBe("string");
  });

  it("reveals expectedDisplay immediately on a correct answer and enforces per-user-per-drill rate limit (429)", async () => {
    const correctAnswer =
      guidedFillDrill.type === "guided_fill"
        ? guidedFillDrill.acceptedAnswers[0]!
        : "";

    const passRes = await checkDrillPost(
      makeJsonRequest({
        unitSlug: sampleUnit.slug,
        drillId: guidedFillDrill.id,
        submission: { filledText: correctAnswer },
      })
    );
    expect(passRes.status).toBe(200);
    const passBody = (await passRes.json()) as Record<string, unknown>;
    expect(passBody.passed).toBe(true);
    expect(passBody.expectedDisplay).toBe(correctAnswer);

    // Exhaust the 10-attempt rate-limit window
    for (let i = 0; i < 9; i++) {
      const r = await checkDrillPost(
        makeJsonRequest({
          unitSlug: sampleUnit.slug,
          drillId: guidedFillDrill.id,
          submission: { filledText: "probe" },
        })
      );
      expect(r.status).toBe(200);
    }

    const rateLimitedRes = await checkDrillPost(
      makeJsonRequest({
        unitSlug: sampleUnit.slug,
        drillId: guidedFillDrill.id,
        submission: { filledText: "probe 11" },
      })
    );
    expect(rateLimitedRes.status).toBe(429);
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

    // When RPC fails, persistExtractedErrorsToVault MUST throw (never silently swallow)
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const mockRpcFailure = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "42501", message: "permission denied for table error_vault_items" },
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
