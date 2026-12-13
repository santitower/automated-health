import type { PlanDay, Profile, Targets } from "../app/planner";

export type AppStage = "onboarding" | "review" | "app";

// Everything in this shape is restored after a reload when account storage is
// enabled. Anything else in the UI (open page, selected day or meal, copy and
// save notices) is temporary and resets on reload. Without account storage the
// whole app is in-memory and a reload starts again from onboarding.
export type PersistedAppState = {
  stage: AppStage;
  profile: Profile | null;
  targets: Targets | null;
  plan: PlanDay[];
  planSeed: number;
  planId: string | null;
  savedMeals: string[];
  removedGroceries: string[];
};

export const emptyAppState: PersistedAppState = {
  stage: "onboarding",
  profile: null,
  targets: null,
  plan: [],
  planSeed: 0,
  planId: null,
  savedMeals: [],
  removedGroceries: [],
};

type PlanRow = { id?: unknown; seed?: unknown; status?: unknown; profile_snapshot?: unknown; targets_snapshot?: unknown; plan_snapshot?: unknown };

export function toPersistedAppState({ profileRow, planRow, savedRows, groceryRows }: {
  profileRow: { profile?: unknown } | null;
  planRow: PlanRow | null;
  savedRows: { meal_name: unknown }[];
  groceryRows: { item_key: unknown }[];
}): PersistedAppState {
  return {
    // The stored plan decides the stage: an approved plan reopens the app, a draft reopens review.
    stage: planRow ? (planRow.status === "approved" ? "app" : "review") : "onboarding",
    profile: (profileRow?.profile ?? planRow?.profile_snapshot ?? null) as Profile | null,
    targets: (planRow?.targets_snapshot ?? null) as Targets | null,
    plan: (planRow?.plan_snapshot ?? []) as PlanDay[],
    planSeed: Number(planRow?.seed ?? 0),
    planId: planRow?.id ? String(planRow.id) : null,
    savedMeals: savedRows.map((row) => String(row.meal_name)),
    // Grocery removals belong to the latest plan only; a draft save clears them.
    removedGroceries: planRow?.id ? groceryRows.map((row) => String(row.item_key)) : [],
  };
}
