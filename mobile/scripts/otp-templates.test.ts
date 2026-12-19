import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { IOS_EMAIL_OTP_REDIRECT, MOBILE_AUTH_CALLBACK_URL } from "../src/config.ts";

const webCallback = "https://firstmovestartsmall.com/auth/callback";

test("the iOS email code marker is distinct from the published Magic Link callback", () => {
  assert.equal(MOBILE_AUTH_CALLBACK_URL, "firstmove://auth/callback");
  assert.equal(IOS_EMAIL_OTP_REDIRECT, "firstmove://auth/ios-otp");
  assert.notEqual(IOS_EMAIL_OTP_REDIRECT, MOBILE_AUTH_CALLBACK_URL);
});

for (const template of ["confirm-signup", "magic-link"]) {
  test(`${template} sends only codes to Web and new iOS, preserving links for all other destinations`, () => {
    const html = readFileSync(
      new URL(`../../docs/release/emails/${template}.html`, import.meta.url),
      "utf8",
    );
    // Check the complete Go template action sequence, including the unconditional fallback.
    const webBranch = `{{ if eq .RedirectTo "${webCallback}" }}`;
    const iosBranch = `{{ else if eq .RedirectTo "${IOS_EMAIL_OTP_REDIRECT}" }}`;
    assert.deepEqual(html.match(/{{.*?}}/gs), [
      webBranch,
      "{{ .Token }}",
      iosBranch,
      "{{ .Token }}",
      "{{ else }}",
      "{{ .ConfirmationURL }}",
      "{{ end }}",
    ]);

    const [codes, links] = html.split("{{ else }}");
    assert.ok(codes && links);
    const content = codes.replace(webBranch, "").replace(iosBranch, "");
    assert.doesNotMatch(content, /<a\b|href\s*=|https?:\/\/|firstmove:\/\//i);
    const ios = codes.split(iosBranch)[1];
    assert.ok(ios);
    assert.match(ios, /Enter this code/);
    assert.match(ios, /输入验证码/);
    assert.match(links, /<a href="{{ \.ConfirmationURL }}">/);
  });
}
