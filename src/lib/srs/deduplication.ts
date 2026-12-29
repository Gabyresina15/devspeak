import { createHash } from "crypto";
import type { ErrorCategory } from "@/types/database";

/**
 * Normalizes a semantic pattern key into canonical snake_case
 * so minor formatting differences map to the same linguistic pattern.
 * Examples:
 *  - "False Friend: Actually" -> "false_friend_actually"
 *  - "past-simple-regular-ed " -> "past_simple_regular_ed"
 */
export function normalizePatternKey(rawPatternKey: string): string {
  const normalized = rawPatternKey
    .toLowerCase()
    .trim()
    .replace(/[\s\-:/]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");

  return normalized.length > 0 ? normalized.slice(0, 96) : "general_pattern";
}

/**
 * Computes deterministic SHA-256 fingerprint for semantic error deduplication:
 * fingerprint = sha256(category + "::" + normalize(pattern_key))
 */
export function computeErrorFingerprint(
  category: ErrorCategory,
  patternKey: string
): { normalizedPatternKey: string; fingerprint: string } {
  const normalizedPatternKey = normalizePatternKey(patternKey);
  const fingerprint = createHash("sha256")
    .update(`${category}::${normalizedPatternKey}`)
    .digest("hex");

  return {
    normalizedPatternKey,
    fingerprint,
  };
}
