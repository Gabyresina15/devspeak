import { z } from "zod";

export const SimulatorModuleSchema = z.enum([
  "standup",
  "pr_review",
  "pair_bug_triage",
  "interview_hr",
  "interview_star",
  "interview_system_design",
]);

export const SimulatorStartSchema = z.object({
  scenarioId: z.string().trim().min(1).max(80),
  customContext: z
    .string()
    .trim()
    .max(2400, "Keep your real-work briefing under 2,400 characters.")
    .nullable()
    .optional()
    .default(null),
});

export const SimulatorTurnSchema = z.object({
  sessionId: z.string().uuid("Invalid practice session ID."),
  message: z
    .string()
    .trim()
    .min(2, "Please write or dictate a response before sending.")
    .max(1800, "Keep each turn under 1,800 characters."),
  inputModality: z.enum(["text", "voice"]),
  explicitHintRequested: z.boolean(),
  highestHintTierUsed: z.number().int().min(0).max(3).default(0),
});

export const SimulatorCompleteSchema = z.object({
  sessionId: z.string().uuid("Invalid practice session ID."),
  durationSeconds: z.number().int().min(0).max(14_400),
});

export const AsyncModuleSchema = z.enum([
  "async_slack",
  "async_pr",
  "async_ticket",
  "async_rfc",
]);

export const AsyncEvaluateSchema = z.object({
  templateId: z.string().trim().min(1).max(80),
  module: AsyncModuleSchema,
  draftText: z
    .string()
    .trim()
    .min(
      20,
      "Write at least 20 characters so the engine can give meaningful 3-tier feedback."
    )
    .max(4000, "Keep async drafts under 4,000 characters."),
  explicitHintRequested: z.boolean(),
  highestHintTierUsed: z.number().int().min(0).max(3).default(0),
});
