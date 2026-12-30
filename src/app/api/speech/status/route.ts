import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { getCloudSpeechEnvStatus } from "@/lib/speech/cloud-speech";

export async function GET() {
  if (!getSupabaseEnv().isConfigured) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const status = getCloudSpeechEnvStatus();
  return NextResponse.json({
    cloudSttConfigured: status.cloudSttConfigured,
    cloudTtsConfigured: status.cloudTtsConfigured,
  });
}
