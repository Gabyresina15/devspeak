import { NextResponse } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { checkAiProviderStatus } from "@/lib/ai/provider";
import { getConfiguredDailyQuota } from "@/lib/ai/quota";
import { getCloudSpeechEnvStatus } from "@/lib/speech/cloud-speech";

export async function GET() {
  const supabaseEnv = getSupabaseEnv();
  const aiStatus = checkAiProviderStatus();
  const speechStatus = getCloudSpeechEnvStatus();

  return NextResponse.json(
    {
      status: "ok",
      service: "devspeak",
      checks: {
        supabaseConfigured: supabaseEnv.isConfigured,
        aiProvider: aiStatus.provider,
        aiConfigured: aiStatus.configured,
        models: {
          fast: aiStatus.fastModel,
          smart: aiStatus.smartModel,
        },
        cloudSpeechConfigured:
          speechStatus.cloudSttConfigured || speechStatus.cloudTtsConfigured,
        dailyQuotaPerUser: getConfiguredDailyQuota(),
      },
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
