import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { loadUserExamContext } from "@/lib/exam/eligibility-server";
import { CEFR_PROMOTION_EXAMS, toClientExamBlueprint } from "@/lib/exam/cefr-exam";
import {
  getRequestProfile,
  getRequestSupabase,
  getRequestUser,
} from "@/lib/supabase/request-cache";

const ExamWorkspace = dynamic(() =>
  import("@/components/exam/exam-workspace").then((mod) => mod.ExamWorkspace)
);

export const metadata: Metadata = {
  title: "CEFR Promotion Exam",
};

export default async function ExamPage() {
  const supabase = await getRequestSupabase();
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getRequestProfile();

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
