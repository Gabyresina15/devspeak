import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * One Supabase server client, auth lookup, and profile read per RSC request.
 * Layouts and pages share this so dashboard navigation does not repeat getUser
 * and profiles.select across the layout and the page.
 */
export const getRequestSupabase = cache(async () => {
  return createSupabaseServerClient();
});

export const getRequestUser = cache(async () => {
  const supabase = await getRequestSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getRequestProfile = cache(async () => {
  const user = await getRequestUser();
  if (!user) {
    return null;
  }

  const supabase = await getRequestSupabase();
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return data;
});
