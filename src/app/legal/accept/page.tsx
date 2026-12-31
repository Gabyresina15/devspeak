import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LegalAcceptForm } from "@/components/legal/legal-accept-form";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { userHasCurrentAccountAcceptances } from "@/lib/legal/acceptance-query";
import { materializePendingSignupConsents } from "@/lib/legal/acceptance";
import { PENDING_LEGAL_COOKIE } from "@/lib/legal/pending-consent";
import { cookies } from "next/headers";
import {
  getRequestSupabase,
  getRequestUser,
} from "@/lib/supabase/request-cache";

export const metadata: Metadata = {
  title: "Aceptación legal",
  robots: { index: false, follow: false },
};

export default async function LegalAcceptPage() {
  await connection();

  if (!getSupabaseEnv().isConfigured) {
    redirect("/login?error=unconfigured");
  }

  const supabase = await getRequestSupabase();
  const user = await getRequestUser();

  if (!user) {
    redirect("/login?next=/legal/accept");
  }

  let accepted = await userHasCurrentAccountAcceptances(supabase, user.id);
  if (!accepted) {
    accepted = await materializePendingSignupConsents({
      userId: user.id,
      metadata: user.user_metadata,
      cookieValue: (await cookies()).get(PENDING_LEGAL_COOKIE)?.value,
    });
  }
  if (accepted) {
    redirect("/dashboard");
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LegalAcceptForm />
    </Suspense>
  );
}
