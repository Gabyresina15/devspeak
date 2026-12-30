import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { formatDbError } from "@/lib/api/db-error";

const RotateCodeSchema = z.object({
  organizationId: z.string().uuid(),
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

  const parsed = RotateCodeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid organizationId is required." },
      { status: 400 }
    );
  }

  const { data: newCode, error } = await supabase.rpc(
    "rotate_organization_invite_code",
    {
      p_organization_id: parsed.data.organizationId,
    }
  );

  if (error || typeof newCode !== "string") {
    return NextResponse.json(
      { error: formatDbError("Could not rotate invite code", error) },
      { status: 403 }
    );
  }

  return NextResponse.json({ inviteCode: newCode });
}
