import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadUserExamContext } from "@/lib/exam/eligibility-server";
import { CEFR_PROMOTION_EXAMS, toClientExamBlueprint } from "@/lib/exam/cefr-exam";
import { ExamWorkspace } from "@/components/exam/exam-workspace";

export const metadata: Metadata = {
  title: "CEFR Promotion Exam",
};

export default async function ExamPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("cefr_level")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.cefr_level) {
    redirect("/onboarding");
  }

  const { eligibility, attempts } = await loadUserExamContext({
    supabase,
    userId: user.id,
    currentLevel: profile.cefr_level,
  });

  const blueprint = eligibility.targetLevel
    ? toClientExamBlueprint(CEFR_PROMOTION_EXAMS[eligibility.targetLevel])
    : null;

  return (
    <ExamWorkspace
      currentLevel={profile.cefr_level}
      eligibility={eligibility}
      blueprint={blueprint}
      pastAttempts={attempts}
    />
  );
}
