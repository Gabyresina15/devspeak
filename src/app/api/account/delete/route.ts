import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

const DeleteAccountSchema = z.object({
  confirmation: z.string().trim().max(40),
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

  const parsed = DeleteAccountSchema.safeParse(body);
  if (!parsed.success || parsed.data.confirmation !== "DELETE MY ACCOUNT") {
    return NextResponse.json(
      { error: 'Type "DELETE MY ACCOUNT" exactly to confirm.' },
      { status: 400 }
    );
  }

  const { error } = await supabase.rpc("delete_own_account", {
    p_confirmation: parsed.data.confirmation,
  });

  if (error) {
    const message = error.message ?? "";
    if (message.includes("Transfer ownership")) {
      return NextResponse.json(
        {
          error:
            "Transfer ownership to another member before deleting the only owner or admin account.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Could not delete the account right now. Please try again." },
      { status: 500 }
    );
  }

  await supabase.auth.signOut();
  return NextResponse.json({ deleted: true });
}
