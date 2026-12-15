import { componentsResources } from "./i18n/resources/components.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const panelSource = readFileSync(
  new URL("./components/account-deletion-panel.tsx", import.meta.url),
  "utf8",
);
const settingsSource = readFileSync(
  new URL("./app/(tabs)/settings.tsx", import.meta.url),
  "utf8",
);

test("authenticated Settings exposes a discoverable deletion panel while Guest renders none", () => {
  assert.match(settingsSource, /<AccountDeletionPanel \/>/);
  assert.match(panelSource, /if \(auth\.status !== "authenticated"\) return null/);
  assert.match(panelSource, /title=\{t\("components.forms.deletion.title"\)\}/);
  assert.equal(componentsResources.en["components.forms.deletion.title"], "Delete account");
});

test("deletion UX requires exact confirmation and a fresh email-link path", () => {
  assert.match(panelSource, /MOBILE_ACCOUNT_DELETION_CONFIRMATION/);
  assert.match(panelSource, /components.forms.deletion.emailFreshLink/);
  assert.match(componentsResources.en["components.forms.deletion.emailFreshLink"], /Email me a fresh sign-in link/);
  assert.ok(componentsResources["zh-Hans"]["components.forms.deletion.emailFreshLink"]);
  assert.match(panelSource, /components.forms.deletion.reauthHelp/);
  assert.match(componentsResources.en["components.forms.deletion.reauthHelp"], /within five minutes/);
  assert.ok(componentsResources["zh-Hans"]["components.forms.deletion.reauthHelp"]);
  assert.match(panelSource, /components.forms.deletion.permanentDelete/);
  assert.match(componentsResources.en["components.forms.deletion.permanentDelete"], /Permanently delete account/);
  assert.ok(componentsResources["zh-Hans"]["components.forms.deletion.permanentDelete"]);
});

test("deletion UX has no obsolete subscription warning or management action", () => {
  assert.doesNotMatch(panelSource, /subscription|Apple billing|RevenueCat|manageSubscription/i);
  assert.match(panelSource, /components.forms.deletion.warning/);
  assert.match(componentsResources.en["components.forms.deletion.warning"], /Permanently delete your First Move account and synced cloud data/);
  assert.ok(componentsResources["zh-Hans"]["components.forms.deletion.warning"]);
});
