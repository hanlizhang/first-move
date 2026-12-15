import { componentsResources } from "./i18n/resources/components.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const accountPanel = readFileSync(
  new URL("./components/account-panel.tsx", import.meta.url),
  "utf8",
);
const provider = readFileSync(
  new URL("./app-state/app-provider.tsx", import.meta.url),
  "utf8",
);
const runtime = readFileSync(
  new URL("./cloud/sync-runtime.ts", import.meta.url),
  "utf8",
);
const hydration = readFileSync(
  new URL("./cloud/read-only-hydration.ts", import.meta.url),
  "utf8",
);

test("Mobile exposes honest authenticated sync states and manual retry", () => {
  const copy = {
    loadingCloud: "Loading cloud progress", setUpSync: "Set up sync",
    pendingSync: "Pending sync", syncing: "Syncing", syncedUpToDate: "Synced · Up to date",
    offlineRetryPending: "Offline · retry pending", syncError: "Sync error",
    retryRefresh: "Retry and refresh", startFresh: "Start fresh",
    continueGuest: "Continue as guest",
  } as const;
  for (const [suffix, label] of Object.entries(copy)) {
    const key = `components.forms.account.${suffix}` as keyof typeof componentsResources.en;
    assert.ok(accountPanel.includes(key));
    assert.equal(componentsResources.en[key], label);
    assert.ok(componentsResources["zh-Hans"][key]);
  }
  assert.match(accountPanel, /components.forms.account.freshSeparate/);
  assert.match(componentsResources.en["components.forms.account.freshSeparate"], /does not upload or merge Guest progress/);
  assert.doesNotMatch(accountPanel, /deferred for iOS|canonical workspace|Web Sync v1/);
  assert.match(provider, /syncRuntimeRef\.current\?\.retry\(\)/);
  assert.match(provider, /runtime\.startFresh\(\)/);
  assert.match(provider, /owner\.kind === "guest"/);
  assert.match(provider, /syncRuntimeRef\.current\?\.mutate\(trackedRecipe\)/);
  assert.match(provider, /useNetworkState\(\)/);
  assert.match(provider, /isConnected === false/);
  assert.match(provider, /isInternetReachable === false/);
  assert.match(provider, /wasOffline && !networkKnownOffline/);
});

test("Mobile reuses the frozen cloud contracts, including explicit empty initialization", () => {
  assert.match(hydration, /cloud_workspace_status/);
  assert.match(hydration, /get_cloud_workspace_v2/);
  assert.match(runtime, /sync_cloud_workspace_v1/);
  assert.match(runtime, /initialize_cloud_workspace_v2/);
  assert.match(runtime, /p_choice: "start_fresh"/);
  assert.match(runtime, /p_payload: \{\}/);
  assert.doesNotMatch(runtime, /console\.(log|warn|error)/);
});
