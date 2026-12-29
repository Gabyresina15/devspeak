import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { getCloudSpeechEnvStatus } from "@/lib/speech/cloud-speech";
import { consumeUserDailyAiQuota } from "@/lib/ai/quota";

const CloudTtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(1200),
  speed: z.number().min(0.5).max(1.5),
});

export async function POST(request: Request) {
  const speechEnv = getCloudSpeechEnvStatus();
  if (!speechEnv.cloudTtsConfigured) {
    return NextResponse.json(
      {
        error:
          "Cloud TTS is not configured (SPEECH_API_KEY unset). Client should use Browser Web Speech TTS fallback.",
        fallbackToBrowser: true,
      },
      { status: 501 }
    );
  }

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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = CloudTtsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid TTS request." },
      { status: 400 }
    );
  }

  const quota = await consumeUserDailyAiQuota(supabase, { isSpeech: true });
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: "Daily cloud speech quota reached. Falling back to browser TTS.",
        fallbackToBrowser: true,
      },
      { status: 429 }
    );
  }

  const upstream = await fetch(`${speechEnv.baseUrl.replace(/\/$/, "")}/audio/speech`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.SPEECH_API_KEY?.trim() ?? ""}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: speechEnv.ttsModel,
      voice: speechEnv.ttsVoice,
      input: parsed.data.text,
      speed: parsed.data.speed,
    }),
  });

  if (!upstream.ok) {
    return NextResponse.json(
      {
        error: "Upstream Cloud TTS request failed. Falling back to browser TTS.",
        fallbackToBrowser: true,
      },
      { status: 502 }
    );
  }

  const audioBuffer = await upstream.arrayBuffer();
  return new NextResponse(audioBuffer, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "audio/mpeg",
      "Cache-Control": "no-store",
    },
  });
}
