import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { inspectAndRedactSecrets } from "@/lib/ai/guardrails";

const FeedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  category: z.enum(["pedagogy", "ux_ui", "bug", "feature_idea", "general"]),
  routePath: z.string().trim().max(120),
  message: z.string().trim().min(8).max(1500),
});

export async function POST(request: Request) {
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

  const parsed = FeedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Feedback must be between 8 and 1500 characters.",
      },
      { status: 400 }
    );
  }

  const safeMessage = inspectAndRedactSecrets(parsed.data.message).sanitizedText;

  const { error } = await supabase.rpc("submit_product_feedback", {
    p_rating: parsed.data.rating,
    p_category: parsed.data.category,
    p_route_path: parsed.data.routePath || "/dashboard",
    p_message: safeMessage,
  });

  if (error) {
    const isRateLimit =
      /wait a few seconds|limit reached/i.test(error.message);
    return NextResponse.json(
      {
        error: isRateLimit
          ? error.message
          : "Could not send feedback right now. Please try again shortly.",
      },
      { status: isRateLimit ? 429 : 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
