import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("PR2 — Owner continuity (SEC-04)", () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/0014_owner_continuity.sql"),
    "utf8"
  );

  it("stops organizations.created_by from cascading when the creator profile is deleted", () => {
    expect(sql).toContain("on delete set null");
    expect(sql).not.toContain("on delete cascade");
    expect(sql).toContain("alter column created_by drop not null");
  });

  it("blocks account deletion for a sole owner or admin while other members remain", () => {
    expect(sql).toContain(
      "Transfer ownership before deleting the only owner or admin account"
    );
    expect(sql).toContain("v_member_count > 1 and v_other_admin_count = 0");
  });

  it("deletes an organization that would otherwise be left with zero members", () => {
    expect(sql).toContain("if v_member_count = 1 then");
    expect(sql).toContain("delete from public.organizations");
  });

  it("adds an ownership transfer RPC limited to the current owner", () => {
    expect(sql).toContain("transfer_organization_ownership");
    expect(sql).toContain("Only the current owner can transfer ownership");
    expect(sql).toContain(
      "grant execute on function public.transfer_organization_ownership(uuid, uuid)"
    );
  });
});
