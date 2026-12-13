import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { reloadNotice, storageMode, type ReloadStage, type StorageMode } from "../app/reload-notice.ts";

const stages: ReloadStage[] = ["onboarding", "review", "groceries", "progress"];

test("storage mode distinguishes memory, account, setup failure and save failure", () => {
  assert.equal(storageMode({ persistenceEnabled: false, lastSaveFailed: false }), "memory");
  assert.equal(storageMode({ persistenceEnabled: false, persistenceWarning: "tables missing", lastSaveFailed: false }), "setup_failed");
  assert.equal(storageMode({ persistenceEnabled: true, lastSaveFailed: false }), "account");
  assert.equal(storageMode({ persistenceEnabled: true, lastSaveFailed: true }), "save_failed");
});

test("memory and setup-failure notices never claim anything is saved", () => {
  for (const mode of ["memory", "setup_failed"] as StorageMode[]) {
    for (const stage of stages) {
      const { text, persists } = reloadNotice(mode, stage);
      assert.equal(persists, false);
      assert.doesNotMatch(text, /\bis saved\b|saved to your account|restores/i, `${mode}/${stage}: ${text}`);
      assert.match(text, /not saved|lost when you reload|only/i, `${mode}/${stage}: ${text}`);
    }
  }
});

test("account notices say what a reload restores at each stage", () => {
  assert.match(reloadNotice("account", "onboarding").text, /when you finish onboarding.*before then starts over/);
  assert.match(reloadNotice("account", "review").text, /reopens this review/);
  assert.match(reloadNotice("account", "groceries").text, /Reloading restores them/);
  assert.equal(reloadNotice("account", "progress").persists, true);
});

test("a failed save says the reload loses that change", () => {
  for (const stage of stages) {
    const { text, persists } = reloadNotice("save_failed", stage);
    assert.equal(persists, false);
    assert.match(text, /not saved.*without that change/);
  }
});

test("the app shows the notice on every stage and no longer hard-codes 'is saved'", async () => {
  const app = await readFile(new URL("../app/nutri-plan-app.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(app, /Your starting point is saved/);
  for (const stage of stages) assert.ok(app.includes(`"${stage}"`), `missing ${stage} notice`);
  assert.match(await readFile(new URL("../app/onboarding.tsx", import.meta.url), "utf8"), /\{reloadNote\}/);
});
