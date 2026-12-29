import { NextResponse } from "next/server";
import { getCloudSpeechEnvStatus } from "@/lib/speech/cloud-speech";

export async function GET() {
  const status = getCloudSpeechEnvStatus();
  return NextResponse.json({
    cloudSttConfigured: status.cloudSttConfigured,
    cloudTtsConfigured: status.cloudTtsConfigured,
  });
}
