import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LegalAcceptForm } from "@/components/legal/legal-accept-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { userHasCurrentAccountAcceptances } from "@/lib/legal/acceptance-query";

export const metadata: Metadata = {
  title: "Aceptación legal",
  robots: { index: false, follow: false },
};

export default async function LegalAcceptPage() {
  await connection();

  if (!getSupabaseEnv().isConfigured) {
    redirect("/login?error=unconfigured");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/legal/accept");
  }

  const accepted = await userHasCurrentAccountAcceptances(supabase, user.id);
  if (accepted) {
    redirect("/dashboard");
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LegalAcceptForm />
    </Suspense>
  );
}
