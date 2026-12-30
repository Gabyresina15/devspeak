import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { formatDbError } from "@/lib/api/db-error";

const TransferSchema = z.object({
  organizationId: z.string().uuid(),
  newOwnerId: z.string().uuid(),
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

  const parsed = TransferSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid organizationId and newOwnerId are required." },
      { status: 400 }
    );
  }

  const { error } = await supabase.rpc("transfer_organization_ownership", {
    p_organization_id: parsed.data.organizationId,
    p_new_owner_id: parsed.data.newOwnerId,
  });

  if (error) {
    return NextResponse.json(
      { error: formatDbError("Could not transfer ownership", error) },
      { status: 400 }
    );
  }

  return NextResponse.json({ transferred: true });
}
