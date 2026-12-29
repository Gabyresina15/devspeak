import { z } from "zod";
import { CefrLevelSchema, DevRoleSchema } from "@/lib/validations/domain";

const OptionalSubScoreSchema = z
  .number()
  .int("Score must be a whole number.")
  .min(0, "Minimum score is 0.")
  .max(100, "Maximum score is 100.")
  .nullable();

export const EfSetSubmissionSchema = z.object({
  devRole: DevRoleSchema,
  assignedLevel: CefrLevelSchema,
  readingScore: OptionalSubScoreSchema,
  listeningScore: OptionalSubScoreSchema,
  speakingScore: OptionalSubScoreSchema,
  writingScore: OptionalSubScoreSchema,
  certificateUrl: z
    .string()
    .trim()
    .url("Enter a valid URL (e.g. https://cert.efset.org/...)")
    .max(300, "URL must be 300 characters or fewer.")
    .nullable(),
});

export type EfSetSubmissionInput = z.infer<typeof EfSetSubmissionSchema>;

export const PlacementObjectiveAnswerSchema = z.object({
  itemId: z.string().trim().min(1).max(40),
  selectedOptionIndex: z.number().int().min(0).max(3),
});

export const PlacementOpenResponseSchema = z.object({
  promptId: z.string().trim().min(1).max(40),
  responseText: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters (Spanglish is okay if you are starting out).")
    .max(900, "Please keep each open answer under 900 characters."),
});

export const InternalPlacementSubmissionSchema = z.object({
  devRole: DevRoleSchema,
  objectiveAnswers: z
    .array(PlacementObjectiveAnswerSchema)
    .length(10, "All 10 progressive questions must be answered."),
  openResponses: z
    .array(PlacementOpenResponseSchema)
    .length(2, "Both short open responses are required."),
});

export type InternalPlacementSubmissionInput = z.infer<
  typeof InternalPlacementSubmissionSchema
>;
