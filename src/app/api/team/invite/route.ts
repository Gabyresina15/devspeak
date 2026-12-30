import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { formatDbError } from "@/lib/api/db-error";

const InviteSchema = z.object({
  organizationId: z.string().uuid(),
  email: z.string().trim().email().max(320),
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

  const parsed = InviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "A valid organization and email are required." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase.rpc("create_organization_invitation", {
    p_organization_id: parsed.data.organizationId,
    p_email: parsed.data.email,
  });

  if (error) {
    return NextResponse.json(
      { error: formatDbError("Could not create invitation", error) },
      { status: 400 }
    );
  }

  return NextResponse.json({ invitationId: data });
}
