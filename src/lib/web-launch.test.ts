import assert from "node:assert/strict";
import test from "node:test";
import manifest from "../app/manifest.ts";

test("the installed app keeps its identity, scope and standalone launch", () => {
  const { id, scope, start_url, display } = manifest();
  assert.equal(id, "/");
  assert.equal(scope, "/");
  assert.equal(start_url, "/app");
  assert.equal(display, "standalone");
});
