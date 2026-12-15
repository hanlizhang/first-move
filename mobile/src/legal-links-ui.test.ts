import { componentsResources } from "./i18n/resources/components.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const panelSource = readFileSync(
  new URL("./components/legal-links-panel.tsx", import.meta.url),
  "utf8",
);
const settingsSource = readFileSync(
  new URL("./app/(tabs)/settings.tsx", import.meta.url),
  "utf8",
);

test("Guest and authenticated Settings both render the legal links", () => {
  assert.match(settingsSource, /<LegalLinksPanel \/>/);
  assert.doesNotMatch(panelSource, /auth\.status/);
});

test("Settings links exactly the three public First Move pages", () => {
  assert.match(panelSource, /label=\{t\("components.forms.legal.privacy"\)\}/);
  assert.equal(componentsResources.en["components.forms.legal.privacy"], "Privacy Policy");
  assert.ok(componentsResources["zh-Hans"]["components.forms.legal.privacy"]);
  assert.match(panelSource, /label=\{t\("components.forms.legal.terms"\)\}/);
  assert.equal(componentsResources.en["components.forms.legal.terms"], "Terms of Use");
  assert.ok(componentsResources["zh-Hans"]["components.forms.legal.terms"]);
  assert.match(panelSource, /label=\{t\("components.forms.legal.support"\)\}/);
  assert.equal(componentsResources.en["components.forms.legal.support"], "Support");
  assert.ok(componentsResources["zh-Hans"]["components.forms.legal.support"]);
  assert.match(panelSource, /accessibilityRole="link"/);
  assert.match(panelSource, /https:\/\/firstmovestartsmall\.com\/privacy/);
  assert.match(panelSource, /https:\/\/firstmovestartsmall\.com\/terms/);
  assert.match(panelSource, /https:\/\/firstmovestartsmall\.com\/support/);
  assert.match(panelSource, /Linking\.openURL/);
});
