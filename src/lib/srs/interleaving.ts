import type { ErrorCategory } from "@/types/database";

export interface InterleavableVaultItem {
  id: string;
  category: ErrorCategory;
  recurrence_count: number;
  next_review_at: string;
}

/**
 * Orders due SRS items using Category Interleaving (Rohrer & Taylor):
 * - Within each category, items are ordered by highest `recurrence_count` first,
 *   then earliest `next_review_at`.
 * - Across the queue, consecutive items alternate categories whenever at least
 *   two categories still have pending items, always preferring the eligible
 *   category bucket whose head item has the highest recurrence urgency.
 */
export function interleaveDueVaultItems<T extends InterleavableVaultItem>(
  dueItems: readonly T[]
): T[] {
  if (dueItems.length <= 1) {
    return [...dueItems];
  }

  const buckets = new Map<ErrorCategory, T[]>();

  for (const item of dueItems) {
    const list = buckets.get(item.category) ?? [];
    list.push(item);
    buckets.set(item.category, list);
  }

  for (const list of buckets.values()) {
    list.sort((a, b) => {
      if (b.recurrence_count !== a.recurrence_count) {
        return b.recurrence_count - a.recurrence_count;
      }
      return (
        new Date(a.next_review_at).getTime() -
        new Date(b.next_review_at).getTime()
      );
    });
  }

  const result: T[] = [];
  let lastCategory: ErrorCategory | null = null;

  while (result.length < dueItems.length) {
    const activeCategories = Array.from(buckets.entries()).filter(
      ([, list]) => list.length > 0
    );

    if (activeCategories.length === 0) break;

    // Prefer categories different from the immediately preceding card
    const distinctCandidates = activeCategories.filter(
      ([cat]) => cat !== lastCategory
    );
    const pool =
      distinctCandidates.length > 0 ? distinctCandidates : activeCategories;

    // Prioritize larger remaining buckets first (provably optimal anti-clustering),
    // breaking ties by highest recurrence_count, then earliest next_review_at
    pool.sort(([, listA], [, listB]) => {
      if (listB.length !== listA.length) {
        return listB.length - listA.length;
      }
      const headA = listA[0];
      const headB = listB[0];
      const recDiff =
        (headB?.recurrence_count ?? 0) - (headA?.recurrence_count ?? 0);
      if (recDiff !== 0) return recDiff;
      return (
        new Date(headA?.next_review_at ?? 0).getTime() -
        new Date(headB?.next_review_at ?? 0).getTime()
      );
    });

    const chosenEntry = pool[0];
    if (!chosenEntry) break;

    const [chosenCat, chosenList] = chosenEntry;
    const nextItem = chosenList.shift();
    if (nextItem) {
      result.push(nextItem);
      lastCategory = chosenCat;
    }
  }

  return result;
}
