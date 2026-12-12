import assert from "node:assert/strict";
import test from "node:test";
import {
  buildGroceryHandoff,
  buildGroceryList,
  calculateTargets,
  defaultProfile,
  generateMealPlan,
  summarizeGroceryReview,
  type PlanDay,
} from "../app/planner.ts";
import { emptyAppState, toPersistedAppState } from "../lib/persisted-state.ts";

// Synthetic test profile and plan only; no real account or health data.
const profile = { ...defaultProfile, name: "Synthetic tester" };
const basePlan = generateMealPlan(profile, calculateTargets(profile));
const items = (plan: PlanDay[]) => buildGroceryList(plan).flatMap((group) => group.items);
const clone = (plan: PlanDay[]): PlanDay[] => structuredClone(plan);

test("a portion change updates the consolidated grocery total for that item only", () => {
  const before = items(basePlan);
  const changed = clone(basePlan);
  const ingredient = changed[0].meals[0].ingredients[0];
  ingredient.quantity += 2;
  const after = items(changed);

  const id = before.find((item) => item.name === ingredient.name && item.unit === ingredient.unit)!.id;
  const beforeItem = before.find((item) => item.id === id)!;
  const afterItem = after.find((item) => item.id === id)!;
  assert.equal(after.length, before.length);
  assert.equal(afterItem.minimumQuantity, Number((beforeItem.minimumQuantity + 2).toFixed(2)));
  for (const item of after.filter((entry) => entry.id !== id)) {
    assert.equal(item.minimumQuantity, before.find((entry) => entry.id === item.id)!.minimumQuantity);
  }
});

test("the consolidated list sums one ingredient across meals but keeps different units apart", () => {
  const plan = clone(basePlan).slice(0, 1);
  plan[0].meals = plan[0].meals.slice(0, 2).map((meal) => ({ ...meal, ingredients: [] }));
  plan[0].meals[0].ingredients = [{ name: "Brown rice", quantity: 0.5, unit: "cup", category: "Grains" }];
  plan[0].meals[1].ingredients = [
    { name: "brown rice", quantity: 0.25, unit: "cup", category: "Grains" },
    { name: "Brown rice", quantity: 100, unit: "g", category: "Grains" },
  ];
  const list = items(plan);
  assert.deepEqual(list.map(({ name, minimumQuantity, unit }) => ({ name, minimumQuantity, unit })), [
    { name: "Brown rice", minimumQuantity: 0.75, unit: "cup" },
    { name: "Brown rice", minimumQuantity: 100, unit: "g" },
  ]);
});

test("a removal stays applied when a portion change alters that item's total", () => {
  const removed = items(basePlan)[0];
  const changed = clone(basePlan);
  for (const day of changed) for (const meal of day.meals) for (const ingredient of meal.ingredients) {
    if (ingredient.name === removed.name && ingredient.unit === removed.unit) ingredient.quantity *= 2;
  }
  const handoff = buildGroceryHandoff(profile, items(changed), [removed.id]);
  assert.equal(handoff.items.some((item) => item.id === removed.id), false);
  assert.equal(handoff.inventoryReview.excludedAsAlreadyOnHand[0].minimumQuantity, Number((removed.minimumQuantity * 2).toFixed(2)));
});

test("grocery counts ignore removals that are no longer on the list", () => {
  const list = items(basePlan);
  const review = summarizeGroceryReview(list, [list[0].id, "produce-ingredient-from-an-old-plan-cup"]);
  assert.deepEqual(review, { totalCount: list.length, removedItemIds: [list[0].id], removedCount: 1, includedCount: list.length - 1 });
  assert.equal(summarizeGroceryReview(list.slice(0, 1), ["a", "b", "c"]).includedCount, 1);
});

test("a reload restores the stored plan, stage, saved meals and that plan's grocery removals", () => {
  const removedId = items(basePlan)[0].id;
  const row = { id: "plan-1", seed: 3, status: "approved", profile_snapshot: profile, targets_snapshot: { calories: 1 }, plan_snapshot: basePlan };
  const restored = toPersistedAppState({ profileRow: { profile }, planRow: row, savedRows: [{ meal_name: "Synthetic bowl" }], groceryRows: [{ item_key: removedId }] });

  assert.equal(restored.stage, "app");
  assert.equal(restored.planId, "plan-1");
  assert.equal(restored.planSeed, 3);
  assert.deepEqual(restored.plan, basePlan);
  assert.deepEqual(restored.savedMeals, ["Synthetic bowl"]);
  assert.deepEqual(restored.removedGroceries, [removedId]);
  assert.equal(summarizeGroceryReview(items(restored.plan), restored.removedGroceries).includedCount, items(basePlan).length - 1);

  assert.equal(toPersistedAppState({ profileRow: null, planRow: { ...row, status: "draft" }, savedRows: [], groceryRows: [] }).stage, "review");
});

test("with no stored plan a reload starts at onboarding and carries no grocery removals", () => {
  assert.deepEqual(toPersistedAppState({ profileRow: null, planRow: null, savedRows: [], groceryRows: [{ item_key: "stray" }] }), emptyAppState);
});

test("only plan, profile, saved meals and grocery removals are persisted", () => {
  assert.deepEqual(Object.keys(emptyAppState).sort(), ["plan", "planId", "planSeed", "profile", "removedGroceries", "savedMeals", "stage", "targets"]);
});
