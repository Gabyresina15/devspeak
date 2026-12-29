import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { getSupabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Sign In",
};

export default function LoginPage() {
  const { isConfigured } = getSupabaseEnv();

  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <AuthForm mode="login" supabaseConfigured={isConfigured} />
    </Suspense>
  );
}
