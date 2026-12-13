export type StorageMode = "memory" | "account" | "setup_failed" | "save_failed";
export type ReloadStage = "onboarding" | "review" | "groceries" | "progress";

export function storageMode({ persistenceEnabled, persistenceWarning, lastSaveFailed }: { persistenceEnabled: boolean; persistenceWarning?: string; lastSaveFailed: boolean }): StorageMode {
  if (!persistenceEnabled) return persistenceWarning ? "setup_failed" : "memory";
  return lastSaveFailed ? "save_failed" : "account";
}

const messages: Record<StorageMode, Record<ReloadStage, string>> = {
  memory: {
    onboarding: "Not saved: without an account, this tab keeps your answers only until you reload or close it.",
    review: "Not saved: this draft plan lives only in this tab. Reloading starts over at onboarding.",
    groceries: "Not saved: your plan and grocery removals live only in this tab. Reloading starts over at onboarding.",
    progress: "Your starting point is kept in this tab only and is lost when you reload.",
  },
  account: {
    onboarding: "Your profile and first plan are saved to your account when you finish onboarding. Reloading before then starts over.",
    review: "This draft is saved to your account. Reloading reopens this review.",
    groceries: "Removals are saved with this plan. Reloading restores them.",
    progress: "Your starting point is saved to your account.",
  },
  setup_failed: {
    onboarding: "Not saved: account storage is unavailable, so nothing here survives a reload.",
    review: "Not saved: account storage is unavailable, so nothing here survives a reload.",
    groceries: "Not saved: account storage is unavailable, so nothing here survives a reload.",
    progress: "Not saved: account storage is unavailable, so your starting point is lost when you reload.",
  },
  save_failed: {
    onboarding: "Your last change was not saved. Reloading shows your last saved state, without that change.",
    review: "Your last change was not saved. Reloading shows your last saved state, without that change.",
    groceries: "Your last change was not saved. Reloading shows your last saved state, without that change.",
    progress: "Your last change was not saved. Reloading shows your last saved state, without that change.",
  },
};

export function reloadNotice(mode: StorageMode, stage: ReloadStage) {
  return { text: messages[mode][stage], persists: mode === "account" };
}
