import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ACCOUNT_CONSENT_TYPES,
  LEGAL_DOCUMENT_VERSION,
  LEGAL_DOCUMENT_VERSIONS,
  currentVersionForConsent,
  hasCurrentAccountAcceptances,
  parseLegalLocale,
} from "@/lib/legal/constants";
import { LEGAL_CHECKBOX_COPY } from "@/lib/legal/copy";
import { getLegalMarkdown } from "@/lib/legal/documents";
import {
  isAcceptanceExemptPath,
  isPublicPath,
} from "@/lib/legal/paths";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

vi.mock("server-only", () => ({}));

const mockGetUser = vi.fn();
const mockAdminInsert = vi.fn();
const mockAdminSelect = vi.fn();

vi.mock("@/lib/supabase/env", () => ({
  getSupabaseEnv: () => ({
    url: "https://staging.supabase.co",
    anonKey: "test-anon-key",
    isConfigured: true,
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getUser: mockGetUser,
    },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  isSupabaseAdminConfigured: () => true,
  createSupabaseAdminClient: () => ({
    from: () => ({
      insert: mockAdminInsert,
      select: () => ({
        eq: () => ({
          in: mockAdminSelect,
        }),
      }),
    }),
  }),
}));

import { POST as acceptLegalPost } from "@/app/api/legal/accept/route";
import { POST as createTeamPost } from "@/app/api/team/create/route";

function makeJsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("PR 3 — Legal pages, consent recording & policy notices", () => {
  beforeEach(() => {
    mockGetUser.mockReset();
    mockAdminInsert.mockReset();
    mockAdminSelect.mockReset();
    mockGetUser.mockResolvedValue({
      data: { user: { id: "11111111-1111-4111-8111-111111111111" } },
    });
    mockAdminInsert.mockResolvedValue({ error: null });
    mockAdminSelect.mockResolvedValue({
      data: ACCOUNT_CONSENT_TYPES.map((consent_type) => ({
        consent_type,
        document_version: currentVersionForConsent(consent_type),
      })),
      error: null,
    });
  });

  it("versions privacy separately so the gate can re-ask only what changed", () => {
    expect(LEGAL_DOCUMENT_VERSIONS.terms).toBe("2026-12-30");
    expect(LEGAL_DOCUMENT_VERSIONS.privacy).toBe("2026-12-31");
    expect(LEGAL_DOCUMENT_VERSIONS.org_admin).toBe("2026-12-31");
    expect(LEGAL_DOCUMENT_VERSION).toBe("2026-12-31");
  });

  it("defaults legal locale to Spanish and only switches on explicit en", () => {
    expect(parseLegalLocale(undefined)).toBe("es");
    expect(parseLegalLocale("es")).toBe("es");
    expect(parseLegalLocale("fr")).toBe("es");
    expect(parseLegalLocale("en")).toBe("en");
  });

  it("requires every current account consent type before treating the user as accepted", () => {
    expect(hasCurrentAccountAcceptances([])).toBe(false);
    expect(
      hasCurrentAccountAcceptances([
        { consent_type: "terms", document_version: LEGAL_DOCUMENT_VERSIONS.terms },
        { consent_type: "privacy", document_version: LEGAL_DOCUMENT_VERSIONS.privacy },
        { consent_type: "age_18", document_version: LEGAL_DOCUMENT_VERSIONS.age_18 },
      ])
    ).toBe(false);
    expect(
      hasCurrentAccountAcceptances(
        ACCOUNT_CONSENT_TYPES.map((consent_type) => ({
          consent_type,
          document_version: currentVersionForConsent(consent_type),
        }))
      )
    ).toBe(true);
    expect(
      hasCurrentAccountAcceptances(
        ACCOUNT_CONSENT_TYPES.map((consent_type) => ({
          consent_type,
          document_version: "2020-01-01",
        }))
      )
    ).toBe(false);
  });

  it("keeps counsel checkbox wording and work-context notices exact", () => {
    expect(LEGAL_CHECKBOX_COPY.es.termsPrivacyAge).toBe(
      "He leído y acepto los Términos y Condiciones y la Política de Privacidad. Declaro ser mayor de 18 años."
    );
    expect(LEGAL_CHECKBOX_COPY.en.termsPrivacyAge).toBe(
      "I have read and agree to the Terms and Conditions and the Privacy Policy. I confirm that I am at least 18 years old."
    );
    expect(LEGAL_CHECKBOX_COPY.es.usTransfer).toBe(
      "Acepto que mis datos se transfieran a EE. UU. (Supabase, Vercel y Meta; Meta puede usarlos para mejorar sus productos)."
    );
    expect(LEGAL_CHECKBOX_COPY.en.usTransfer).toBe(
      "I agree to my data being transferred to the US (Supabase, Vercel and Meta; Meta may use it to improve its products)."
    );
    expect(LEGAL_CHECKBOX_COPY.es.usTransferDetailsToggle).toBe(
      "Ver qué significa"
    );
    expect(LEGAL_CHECKBOX_COPY.en.usTransferDetailsToggle).toBe(
      "See what this means"
    );
    expect(LEGAL_CHECKBOX_COPY.es.checkBothBoxes).toBe(
      "Marcá las dos casillas para continuar"
    );
    expect(LEGAL_CHECKBOX_COPY.en.checkBothBoxes).toBe(
      "Check both boxes to continue"
    );
    expect(LEGAL_CHECKBOX_COPY.es.trustLine).toBe(
      "No guardamos audio. Podés borrar tu cuenta cuando quieras."
    );
    expect(LEGAL_CHECKBOX_COPY.en.trustLine).toBe(
      "We don't store audio. You can delete your account anytime."
    );
    expect(LEGAL_CHECKBOX_COPY.es.withdrawTransfer).toBe(
      "Retirar el consentimiento de transferencia a EE. UU. implica eliminar tu cuenta."
    );
    expect(LEGAL_CHECKBOX_COPY.es.orgAdmin).toContain(
      "Declaro que tengo facultades para aceptar los Términos y Condiciones"
    );
    expect(LEGAL_CHECKBOX_COPY.es.workContextNotice).toBe(
      "No pegues código, credenciales ni datos de clientes."
    );
    expect(LEGAL_CHECKBOX_COPY.en.workContextNotice).toBe(
      "Don't paste code, credentials or client data."
    );
  });

  it("renders the counsel markdown without altering Spanish-prevails language clauses", () => {
    const privacyEs = getLegalMarkdown("privacy", "es");
    const termsEs = getLegalMarkdown("terms", "es");
    const privacyEn = getLegalMarkdown("privacy", "en");
    expect(privacyEs).toContain(
      "Si hay diferencias entre ambas versiones, prevalece la versión en español."
    );
    expect(termsEs).toContain("Gabriel Resina");
    expect(privacyEn).toContain("the Spanish version prevails");
    expect(privacyEs).toBe(
      fs.readFileSync(
        path.join(process.cwd(), "src/content/legal/privacy.es.md"),
        "utf8"
      )
    );
    expect(privacyEs).toContain("si estuviste activo en los últimos 7 días");
    expect(LEGAL_CHECKBOX_COPY.es.orgAdmin).toContain(
      "si estuvieron activos en la última semana"
    );
  });

  it("exposes /privacy and /terms as public routes and keeps the acceptance gate authenticated", () => {
    expect(isPublicPath("/privacy")).toBe(true);
    expect(isPublicPath("/terms")).toBe(true);
    expect(isPublicPath("/legal/accept")).toBe(false);
    expect(isAcceptanceExemptPath("/legal/accept")).toBe(true);
    expect(isAcceptanceExemptPath("/dashboard")).toBe(false);
    expect(isAcceptanceExemptPath("/api/legal/accept")).toBe(true);
    expect(isAcceptanceExemptPath("/api/simulator/start")).toBe(false);

    const rb = robots();
    const firstRule = Array.isArray(rb.rules) ? rb.rules[0] : rb.rules;
    expect(firstRule?.allow).toContain("/privacy");
    expect(firstRule?.allow).toContain("/terms");

    const urls = sitemap().map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith("/privacy"))).toBe(true);
    expect(urls.some((url) => url.endsWith("/terms"))).toBe(true);
  });

  it("hardens 0013_legal_acceptances.sql as append-only, FORCE RLS, and client-insert revoked", () => {
    const sql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/0013_legal_acceptances.sql"
      ),
      "utf8"
    );
    expect(sql).toContain(
      "alter table public.legal_acceptances enable row level security;"
    );
    expect(sql).toContain(
      "alter table public.legal_acceptances force row level security;"
    );
    expect(sql).toContain(
      "revoke all on table public.legal_acceptances from anon, public, authenticated;"
    );
    expect(sql).toContain(
      "grant select on table public.legal_acceptances to authenticated;"
    );
    expect(sql).toContain("legal_acceptances_select_own");
    expect(sql).toContain("new.accepted_at := now();");
    expect(sql).toContain("legal_acceptances is append-only");
    expect(sql).toContain("accepted_at timestamptz not null default now()");
  });

  it("rejects legal acceptance posts that omit either required consent", async () => {
    const missingTransfer = await acceptLegalPost(
      makeJsonRequest("http://localhost:3000/api/legal/accept", {
        termsPrivacyAge: true,
        usTransfer: false,
      })
    );
    expect(missingTransfer.status).toBe(400);

    const missingTerms = await acceptLegalPost(
      makeJsonRequest("http://localhost:3000/api/legal/accept", {
        termsPrivacyAge: false,
        usTransfer: true,
      })
    );
    expect(missingTerms.status).toBe(400);
    expect(mockAdminInsert).not.toHaveBeenCalled();
  });

  it("records current-version acceptances only after both consents are true", async () => {
    const res = await acceptLegalPost(
      makeJsonRequest("http://localhost:3000/api/legal/accept", {
        termsPrivacyAge: true,
        usTransfer: true,
      })
    );
    expect(res.status).toBe(200);
    expect(mockAdminInsert).toHaveBeenCalledTimes(4);
    expect(mockAdminInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "11111111-1111-4111-8111-111111111111",
        org_id: null,
      })
    );
  });

  it("rejects team creation unless the org-admin declaration is accepted", async () => {
    const res = await createTeamPost(
      makeJsonRequest("http://localhost:3000/api/team/create", {
        name: "Acme Nearshore",
        seatLimit: 5,
      })
    );
    expect(res.status).toBe(400);
    const payload = (await res.json()) as { error?: string };
    expect(payload.error).toMatch(/organizational authority/i);
  });
});
