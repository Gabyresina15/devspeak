import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { formatDbError } from "@/lib/api/db-error";

const CreateOrgSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Company or team name must be at least 2 characters.")
    .max(80, "Keep team name under 80 characters."),
  seatLimit: z.number().int().min(2).max(50).optional().default(15),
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

  const parsed = CreateOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid team details." },
      { status: 400 }
    );
  }

  const { data: rows, error } = await supabase.rpc("create_organization", {
    p_name: parsed.data.name,
    p_seat_limit: parsed.data.seatLimit,
  });

  if (error) {
    return NextResponse.json(
      { error: formatDbError("Could not create team workspace", error) },
      { status: 400 }
    );
  }

  const org = Array.isArray(rows) ? rows[0] : undefined;
  return NextResponse.json({ organization: org ?? null });
}
