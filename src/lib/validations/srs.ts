import { z } from "zod";
import { ErrorCategorySchema } from "@/lib/validations/domain";

export const SrsExerciseTypeSchema = z.enum([
  "cloze_technical",
  "rephrase_professional",
  "translate_context",
]);

export const ConfidenceLevelSchema = z.enum(["guess", "unsure", "confident"]);

export const SrsReviewSubmissionSchema = z.object({
  itemId: z.string().uuid("Invalid Error Vault item ID."),
  exerciseType: SrsExerciseTypeSchema,
  promptShown: z.string().trim().min(1).max(800),
  userAnswer: z
    .string()
    .trim()
    .min(1, "Type your active recall answer before submitting.")
    .max(600, "Answer must be 600 characters or fewer."),
  usedHint: z.boolean(),
  confidence: ConfidenceLevelSchema.optional().default("confident"),
});

export type SrsReviewSubmissionInput = z.infer<
  typeof SrsReviewSubmissionSchema
>;

export const CreateVaultItemSchema = z.object({
  patternKey: z
    .string()
    .trim()
    .min(2, "Provide a short pattern identifier (e.g. 'phrasal_roll_back').")
    .max(90),
  category: ErrorCategorySchema,
  originalPhrase: z
    .string()
    .trim()
    .min(2, "Provide the original phrase or Spanish cue.")
    .max(400),
  correctedPhrase: z
    .string()
    .trim()
    .min(2, "Provide the target professional English phrase.")
    .max(400),
  explanation: z
    .string()
    .trim()
    .min(4, "Add a brief rule or usage note.")
    .max(600),
  technicalContext: z.string().trim().max(240).nullable(),
});

export type CreateVaultItemInput = z.infer<typeof CreateVaultItemSchema>;
