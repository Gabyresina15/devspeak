import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { getCloudSpeechEnvStatus } from "@/lib/speech/cloud-speech";
import { consumeUserDailyAiQuota } from "@/lib/ai/quota";

export async function POST(request: Request) {
  const speechEnv = getCloudSpeechEnvStatus();
  if (!speechEnv.cloudSttConfigured) {
    return NextResponse.json(
      {
        error:
          "Cloud STT is not configured (SPEECH_API_KEY unset). Use Browser Web Speech API or text fallback.",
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

  const quota = await consumeUserDailyAiQuota(supabase, { isSpeech: true });
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: "Daily cloud speech quota reached. Switched to local browser/text mode.",
        fallbackToBrowser: true,
      },
      { status: 429 }
    );
  }

  let incomingForm: FormData;
  try {
    incomingForm = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data with an 'audio' file." },
      { status: 400 }
    );
  }

  const audioBlob = incomingForm.get("audio");
  if (!(audioBlob instanceof Blob)) {
    return NextResponse.json(
      { error: "Missing 'audio' Blob in form data." },
      { status: 400 }
    );
  }

  if (audioBlob.size > 8 * 1024 * 1024) {
    return NextResponse.json(
      { error: "Audio clip exceeds 8 MB limit." },
      { status: 413 }
    );
  }

  const upstreamForm = new FormData();
  upstreamForm.append("file", audioBlob, "speech.webm");
  upstreamForm.append("model", speechEnv.sttModel);
  upstreamForm.append("language", "en");

  const upstream = await fetch(
    `${speechEnv.baseUrl.replace(/\/$/, "")}/audio/transcriptions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SPEECH_API_KEY?.trim() ?? ""}`,
      },
      body: upstreamForm,
    }
  );

  if (!upstream.ok) {
    return NextResponse.json(
      {
        error: "Upstream Cloud STT transcription failed.",
        fallbackToBrowser: true,
      },
      { status: 502 }
    );
  }

  const result = (await upstream.json()) as { text?: string };
  return NextResponse.json({
    transcript: result.text?.trim() ?? "",
  });
}
