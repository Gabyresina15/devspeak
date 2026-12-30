import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  CEFR_PROMOTION_EXAMS,
  EF_SET_BAND_RANGES,
  EXAM_POLICY,
  type PromotableCefrTarget,
} from "@/lib/exam/cefr-exam";
import { CEFR_LEVEL_META, DEV_ROLE_OPTIONS } from "@/lib/validations/domain";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

const TokenSchema = z.string().uuid();

function resolveAppOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (raw) {
    try {
      return new URL(raw).origin;
    } catch {
      // Fallback safely
    }
  }
  return "https://devspeak-five.vercel.app";
}

async function fetchVerifiedCertificate(token: string) {
  if (!getSupabaseEnv().isConfigured) return null;
  const parsed = TokenSchema.safeParse(token);
  if (!parsed.success) return null;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_public_verified_certificate", {
    p_share_token: parsed.data,
  });

  if (error || !Array.isArray(data) || data.length === 0) {
    return null;
  }
  return data[0] ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const cert = await fetchVerifiedCertificate(token);

  if (!cert) {
    return {
      title: "Certificate Not Found",
      robots: { index: false, follow: false },
    };
  }

  const title = `Verified CEFR ${cert.certified_level} Technical English Credential — ${cert.holder_name}`;
  const description = `${cert.holder_name} passed DevSpeak's non-compensatory 4-skill CEFR ${cert.certified_level} engineering communication exam (Overall ${cert.overall_score}/100, EF SET Equivalent ${cert.ef_set_equivalent}/100).`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicVerifyCertificatePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const cert = await fetchVerifiedCertificate(token);

  if (!cert) {
    notFound();
  }

  const appOrigin = resolveAppOrigin();
  const certUrl = `${appOrigin}/verify/${token}`;
  const issuedDate = new Date(cert.issued_at);
  const issueYear = issuedDate.getUTCFullYear();
  const issueMonth = issuedDate.getUTCMonth() + 1;

  const roleLabel =
    DEV_ROLE_OPTIONS.find((r) => r.value === cert.dev_role)?.label ??
    "Full-Stack";
  const levelMeta = CEFR_LEVEL_META[cert.certified_level];
  const efRange = EF_SET_BAND_RANGES[cert.certified_level];
  const blueprint =
    cert.certified_level !== "A1"
      ? CEFR_PROMOTION_EXAMS[cert.certified_level as PromotableCefrTarget]
      : null;

  const linkedInAddCertUrl = new URL("https://www.linkedin.com/profile/add");
  linkedInAddCertUrl.searchParams.set("startTask", "CERTIFICATION_NAME");
  linkedInAddCertUrl.searchParams.set(
    "name",
    `DevSpeak Technical English — CEFR ${cert.certified_level} (${levelMeta.bandTitle})`
  );
  linkedInAddCertUrl.searchParams.set("organizationName", "DevSpeak");
  linkedInAddCertUrl.searchParams.set("issueYear", String(issueYear));
  linkedInAddCertUrl.searchParams.set("issueMonth", String(issueMonth));
  linkedInAddCertUrl.searchParams.set("certUrl", certUrl);
  linkedInAddCertUrl.searchParams.set("certId", cert.certificate_code);

  const linkedInSharePostUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(certUrl)}`;

  const skills = [
    {
      label: "Reading & Applied Grammar",
      score: cert.reading_score,
      floor: EXAM_POLICY.cutScores.reading,
    },
    {
      label: "Blind Call Listening & Dictation",
      score: cert.listening_score,
      floor: EXAM_POLICY.cutScores.listening,
    },
    {
      label: "Timed Async Engineering Writing",
      score: cert.writing_score,
      floor: EXAM_POLICY.cutScores.writing,
    },
    {
      label: "Timed Oral Delivery & Fluency",
      score: cert.speaking_score,
      floor: EXAM_POLICY.cutScores.speaking,
    },
  ];

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground sm:px-8 sm:py-16">
      <div className="mx-auto max-w-3xl space-y-8">
        {/* Top Minimal Brand Bar */}
        <header className="flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-primary/35 bg-primary/15 text-primary">
              <Terminal className="h-3.5 w-3.5" />
            </div>
            <span>DevSpeak</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Cryptographically Verified Credential
          </span>
        </header>

        {/* Official Certificate Surface */}
        <main className="space-y-7 rounded-2xl border border-primary/35 bg-gradient-to-b from-primary/[0.08] via-card/90 to-card/70 p-6 shadow-2xl sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/50 pb-6">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                <Award className="h-4 w-4" />
                4-Skill Non-Compensatory CEFR Certification
              </span>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {cert.holder_name}
              </h1>
              <p className="text-xs text-muted-foreground sm:text-sm">
                {roleLabel} Engineering Track • Promoted from CEFR{" "}
                {cert.from_level} to{" "}
                <strong className="text-foreground">
                  CEFR {cert.certified_level}
                </strong>
              </p>
            </div>

            <div className="rounded-xl border border-primary/40 bg-zinc-950/80 px-4 py-3 text-right font-mono">
              <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                Certified Level
              </span>
              <span className="text-2xl font-bold text-primary">
                CEFR {cert.certified_level}
              </span>
              <span className="block text-[11px] text-emerald-300">
                EF SET Est. {cert.ef_set_equivalent}/100
              </span>
            </div>
          </div>

          {blueprint && (
            <div className="space-y-1.5 text-xs leading-relaxed sm:text-sm">
              <p className="font-semibold text-foreground">
                {blueprint.cefrStageName}
              </p>
              <p className="text-muted-foreground">{blueprint.canDoSummary}</p>
            </div>
          )}

          {/* 4-Skill Non-Compensatory Evidence Grid */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <h2 className="font-semibold text-foreground">
                Verified 4-Skill Non-Compensatory Score Profile
              </h2>
              <span className="font-mono text-muted-foreground">
                Overall:{" "}
                <strong className="text-foreground">
                  {cert.overall_score}/100
                </strong>{" "}
                • Scale: {efRange.label}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {skills.map((s) => (
                <div
                  key={s.label}
                  className="space-y-2 rounded-xl border border-emerald-500/25 bg-zinc-950/65 p-3.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">
                      {s.label}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {s.score}/100
                    </span>
                  </div>
                  <Progress value={s.score} className="h-1.5" />
                  <p className="font-mono text-[10px] text-muted-foreground">
                    Cleared non-compensatory floor (≥ {s.floor}/100)
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Metadata & LinkedIn Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/50 pt-5 text-xs">
            <div className="space-y-0.5 font-mono text-[11px] text-muted-foreground">
              <p>
                Credential ID:{" "}
                <strong className="text-foreground">
                  {cert.certificate_code}
                </strong>
              </p>
              <p>
                Issued:{" "}
                {issuedDate.toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm">
                <a
                  href={linkedInAddCertUrl.toString()}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Add to LinkedIn Certifications
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
              <Button asChild variant="outline" size="sm">
                <a
                  href={linkedInSharePostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Share on LinkedIn
                </a>
              </Button>
            </div>
          </div>
        </main>

        {/* Viral Product Discovery Footer for Visitors from LinkedIn */}
        <footer className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border/60 bg-card/45 p-5 sm:flex-row sm:items-center">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-foreground">
              Preparing for international remote engineering roles?
            </p>
            <p className="text-xs text-muted-foreground">
              Benchmark your technical English (A1 → C2) and practice live
              Standups, PR Reviews, and Connected Speech free on DevSpeak.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href="/">
              Try Live Preview
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </footer>
      </div>
    </div>
  );
}
