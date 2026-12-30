import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectSourceFiles(fullPath));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      out.push(fullPath);
    }
  }
  return out;
}

describe("0017 — explicit service_role table grants for hosted Supabase", () => {
  const migrationsDir = path.join(process.cwd(), "supabase", "migrations");
  const migration0017 = fs.readFileSync(
    path.join(migrationsDir, "0017_service_role_grants.sql"),
    "utf8"
  );
  const allMigrations = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => fs.readFileSync(path.join(migrationsDir, f), "utf8"))
    .join("\n")
    .toLowerCase();

  it("explicitly grants service_role privileges on every table queried via createSupabaseAdminClient()", () => {
    const srcFiles = collectSourceFiles(path.join(process.cwd(), "src"));
    const usedTables = new Set<string>();

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, "utf8");
      if (!content.includes("createSupabaseAdminClient")) continue;
      for (const match of content.matchAll(
        /admin\s*\.\s*from\s*\(\s*["']([a-z0-9_]+)["']\s*\)/g
      )) {
        usedTables.add(match[1]!);
      }
    }

    expect(usedTables.has("legal_acceptances")).toBe(true);
    expect(usedTables.size).toBeGreaterThanOrEqual(7);

    for (const table of usedTables) {
      const re = new RegExp(
        `grant\\s+[^;]*select[^;]*on\\s+(?:table\\s+)?public\\.${table}\\s+to\\s+service_role\\b`
      );
      expect(allMigrations, `Missing explicit service_role SELECT grant for ${table}`).toMatch(re);
    }
  });

  it("keeps legal_acceptances append-only for service_role and never touches anon or authenticated", () => {
    const lower = migration0017.toLowerCase();
    expect(lower).toContain(
      "grant select, insert on table public.legal_acceptances to service_role;"
    );
    expect(lower).not.toMatch(
      /grant[^;]*(update|delete)[^;]*on\s+(?:table\s+)?public\.legal_acceptances/
    );
    expect(lower).not.toMatch(/\b(grant|revoke)\b[^;]*\b(anon|authenticated)\b/);
  });
});
