import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { formatDbError } from "@/lib/api/db-error";

const JoinOrgSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .min(6, "Enter a valid invite code.")
    .max(32, "Invite code is too long."),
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

  const parsed = JoinOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid invite code." },
      { status: 400 }
    );
  }

  const { data: rows, error } = await supabase.rpc(
    "join_organization_by_code",
    {
      p_invite_code: parsed.data.inviteCode.toUpperCase(),
    }
  );

  if (error) {
    return NextResponse.json(
      { error: formatDbError("Could not join team workspace", error) },
      { status: 400 }
    );
  }

  const joined = Array.isArray(rows) ? rows[0] : undefined;
  return NextResponse.json({ membership: joined ?? null });
}
