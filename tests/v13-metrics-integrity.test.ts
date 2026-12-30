import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CEFR_PROMOTION_EXAMS,
  toClientExamBlueprint,
} from "@/lib/exam/cefr-exam";
import { getPublicPlacementObjectiveItems } from "@/lib/onboarding/placement-items";
import {
  LISTENING_CLIPS,
  getPublicListeningClips,
  gradeListeningClipSubmission,
} from "@/lib/listening/clips";
import {
  FOUNDATION_UNITS,
  getPublicFoundationUnits,
} from "@/lib/learn/curriculum";

function listFilesRecursive(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      results.push(full);
    }
  }
  return results;
}

describe("PR 1 — Metrics Integrity, Server-Only Admin Boundary & Answer Key Stripping (SEC-01/02/03/06/07, BUG-01)", () => {
  it("enforces server-only guardrails on src/lib/supabase/admin.ts and prevents client imports", () => {
    const adminSource = fs.readFileSync(
      path.join(process.cwd(), "src/lib/supabase/admin.ts"),
      "utf8"
    );

    expect(adminSource).toContain('import "server-only"');
    expect(adminSource).toContain("process.env.SUPABASE_SERVICE_ROLE_KEY");
    expect(adminSource).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE");

    const allClientFiles = listFilesRecursive(
      path.join(process.cwd(), "src/components")
    );
    for (const file of allClientFiles) {
      const content = fs.readFileSync(file, "utf8");
      expect(content, `${file} must never import supabase/admin`).not.toContain(
        "@/lib/supabase/admin"
      );
    }
  });

  it("strips answer keys from client exam, placement, and listening projections (SEC-06)", () => {
    const clientExam = toClientExamBlueprint(CEFR_PROMOTION_EXAMS.B2);
    const examJson = JSON.stringify(clientExam);
    expect(examJson).not.toContain("correctIndex");
    expect(examJson).not.toContain("dictationTarget");
    expect(clientExam.reading.items).toHaveLength(6);
    expect(clientExam.listening.questions).toHaveLength(3);

    const clientPlacement = getPublicPlacementObjectiveItems();
    const placementJson = JSON.stringify(clientPlacement);
    expect(placementJson).not.toContain("correctOptionIndex");
    expect(clientPlacement).toHaveLength(10);

    const clientClips = getPublicListeningClips();
    const clipsJson = JSON.stringify(clientClips);
    expect(clipsJson).not.toContain("correctIndex");
    expect(clipsJson).not.toContain("explanationEs");
    expect(clipsJson).not.toContain("explanationEn");
    expect(clientClips).toHaveLength(LISTENING_CLIPS.length);

    const clientUnits = getPublicFoundationUnits();
    const unitsJson = JSON.stringify(clientUnits);
    expect(unitsJson).not.toContain("expectedTokens");
    expect(unitsJson).not.toContain("acceptedAnswers");
    expect(unitsJson).not.toContain("hintPlaceholder");
    expect(unitsJson).not.toContain("correctIndex");
    expect(clientUnits).toHaveLength(FOUNDATION_UNITS.length);
  });

  it("ensures client components never import server answer-key banks (SEC-06)", () => {
    const examClient = fs.readFileSync(
      path.join(process.cwd(), "src/components/exam/exam-workspace.tsx"),
      "utf8"
    );
    expect(examClient).not.toContain("CEFR_PROMOTION_EXAMS");
    expect(examClient).not.toContain("@/lib/exam/cefr-exam");

    const onboardingClient = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/components/onboarding/onboarding-hub.tsx"
      ),
      "utf8"
    );
    expect(onboardingClient).not.toContain("PLACEMENT_OBJECTIVE_ITEMS");
    expect(onboardingClient).not.toContain("@/lib/onboarding/placement-items");

    const listeningClient = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/components/listening/listening-workspace.tsx"
      ),
      "utf8"
    );
    expect(listeningClient).not.toContain("LISTENING_CLIPS");
    expect(listeningClient).not.toContain("@/lib/listening/clips");

    const learnClient = fs.readFileSync(
      path.join(process.cwd(), "src/components/learn/learn-workspace.tsx"),
      "utf8"
    );
    expect(learnClient).not.toContain("FOUNDATION_UNITS");
    expect(learnClient).not.toContain("@/lib/learn/curriculum");
  });

  it("grades listening submissions strictly server-side (SEC-02)", () => {
    const clip = LISTENING_CLIPS[0]!;
    const perfect = gradeListeningClipSubmission(
      clip,
      {
        [clip.comprehension[0].id]: clip.comprehension[0].correctIndex,
        [clip.comprehension[1].id]: clip.comprehension[1].correctIndex,
      },
      clip.dictation.targetSentence
    );
    expect(perfect.combinedScore).toBe(100);
    expect(perfect.comprehensionPercent).toBe(100);
    expect(perfect.comprehensionResults.every((r) => r.isCorrect)).toBe(true);

    const wrong = gradeListeningClipSubmission(
      clip,
      {
        [clip.comprehension[0].id]: (clip.comprehension[0].correctIndex + 1) % 3,
        [clip.comprehension[1].id]: (clip.comprehension[1].correctIndex + 1) % 3,
      },
      "completely wrong words"
    );
    expect(wrong.comprehensionPercent).toBe(0);
    expect(wrong.combinedScore).toBeLessThan(20);
  });

  it("revokes client metric writes and locks exam/lesson RPCs to service_role in 0012", () => {
    const sql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/0012_metrics_integrity_hardening.sql"
      ),
      "utf8"
    );

    expect(sql).toContain(
      "revoke insert, update, delete on table public.profiles from authenticated;"
    );
    expect(sql).not.toMatch(
      /grant update\s*\([^)]*cefr_level[^)]*\)\s*on table public\.profiles to authenticated/i
    );
    expect(sql).toContain(
      "revoke insert, update, delete on table public.practice_sessions from authenticated;"
    );
    expect(sql).toContain(
      "revoke insert, update, delete on table public.session_turns from authenticated;"
    );
    expect(sql).toContain(
      "revoke insert, update, delete on table public.lesson_completions from authenticated;"
    );
    expect(sql).toContain(
      "revoke insert, update, delete on table public.cefr_assessments from authenticated;"
    );
    expect(sql).toContain(
      "revoke insert, update, delete on table public.srs_review_logs from authenticated;"
    );
    expect(sql).toContain(
      "revoke insert, update on table public.error_vault_items from authenticated;"
    );
    expect(sql).toContain(
      "revoke execute on function public.record_cefr_exam_attempt("
    );
    expect(sql).toContain(
      "grant execute on function public.record_cefr_exam_attempt_server("
    );
    expect(sql).toContain("to service_role;");
    expect(sql).toContain("cefr_level_source");
  });

  it("never persists fabricated fallback scores when AI fails (BUG-01)", () => {
    const routesToCheck = [
      "src/app/api/simulator/complete/route.ts",
      "src/app/api/speaking/evaluate/route.ts",
      "src/app/api/async-lab/evaluate/route.ts",
      "src/app/api/exam/submit/route.ts",
      "src/app/api/onboarding/placement/route.ts",
    ];

    for (const relPath of routesToCheck) {
      const src = fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
      expect(src, `${relPath} must return 503 on AI failure`).toContain(
        "{ status: 503 }"
      );
      expect(src, `${relPath} must not persist fake clarityScore: 76`).not.toContain(
        "clarityScore: 76"
      );
      expect(src, `${relPath} must not persist fake clarityScore: 75`).not.toContain(
        "clarityScore: 75"
      );
      expect(src, `${relPath} must not build offline heuristic exam scores`).not.toContain(
        "buildFallbackProductiveEval"
      );
      expect(src, `${relPath} must not persist heuristic placement levels`).not.toContain(
        "buildDeterministicFallbackEvaluation"
      );
    }

    // Protect verified_exam CEFR level from EF SET self-report overwrite
    const efSetSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/onboarding/ef-set/route.ts"),
      "utf8"
    );
    expect(efSetSrc).toContain('cefr_level_source === "verified_exam"');
    expect(efSetSrc).toContain("{ status: 409 }");
  });
});
