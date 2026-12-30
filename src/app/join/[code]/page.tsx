import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { JoinTeamCard } from "@/components/team/join-team-card";

export const metadata: Metadata = {
  title: "Join Team Workspace",
  robots: { index: false, follow: false },
};

export default async function JoinTeamPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const cleanCode = code.trim().toUpperCase();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/join/${cleanCode}`)}`);
  }

  return <JoinTeamCard inviteCode={cleanCode} />;
}
