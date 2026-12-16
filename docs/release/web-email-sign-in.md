# Web email sign-in

The Web App accepts an existing PKCE link or a code from a code-only email.
A mail scanner can redeem a single-use link before the browser reaches it.
Printing a code next to that same link can leave both unusable.
Changing the callback alone cannot recover a consumed link.

## Before enabling codes

1. Use a test project and a fixed test origin first. Check Auth → URL Configuration. In production, expect Site URL `https://firstmovestartsmall.com` and allow the exact redirect `https://firstmovestartsmall.com/auth/callback`. Keep existing mobile and account flows. Do not add a wildcard for arbitrary preview hosts.
2. Check **both** Confirm signup and Magic Link. The former covers the first request for a new address. Keep the existing subjects and bodies available for rollback. Check subjects, preheaders and text for link-only wording.
3. After the compatible Web UI is available, condition the body on the exact Web redirect in each template. In staging substitute its approved callback. For example, insert this opening block before the current HTML, then add `{{ end }}` after that HTML. Leave the existing HTML intact in the `else` branch.

```html
{{ if eq .RedirectTo "https://firstmovestartsmall.com/auth/callback" }}
  <p>Enter this code in First Move to confirm your email and sign in.</p>
  <p><strong>{{ .Token }}</strong></p>
  <p>If you did not request this email, you can ignore it.</p>
{{ else }}
```

The Web branch must have no sign-in URL, including hidden links. Keep the mobile `firstmove://auth/callback`, account deletion and other destinations on their current path. Preview and test both branches before approval. Undo by restoring the previously saved templates. No schema change is needed.

The Web form sends the latest code directly to Supabase with `verifyOtp` and `type: "email"`. A `token_hash` confirmation link would still need an explicit human confirmation step before verification to resist prefetch. This release does not redeem hashes on GET.

## Real inbox acceptance

Use only controlled mailboxes and synthetic tasks. Keep mail contents, screenshots of credentials, raw URLs, tokens and headers out of reports.

- Start on `/app` in a normal browser profile. Add a uniquely named guest task. Test one **unused** address and one **confirmed** address. Include a Microsoft 365 inbox with normal link protection enabled.
- **Link templates** — send once from Settings. Open only the latest email in a second tab in the same profile. Both tabs should show signed-in state when focused. Reload each and confirm the same account. A different isolated browser, an expired or reused link, and a success URL without a session must show a recoverable error. Do not send multiple emails during this check.
- **Code-only templates** — keep the requesting tab open, read the email on any device and use *My email has a code*. Check that an incorrect code fails, the correct one signs in, and reloading preserves the session. Check a used code cannot sign in again. Test the iOS template separately.
- In both cases verify the original guest task, points and planning data. Do not choose import or cloud replacement for this check. Verify sign-out, reload, and a different test account in a separate profile. The first account's cloud data must stay private.
- In Supabase compare events by time and outcome only. PKCE requires successful verification **and** a token exchange. Code entry returns the session on verification. Both require successful user restoration on `/app`. Confirmation alone is insufficient.

See Supabase's [email prefetching guidance](https://supabase.com/docs/guides/auth/auth-email-templates#email-prefetching), [passwordless email guide](https://supabase.com/docs/guides/auth/auth-email-passwordless), [verifyOtp reference](https://supabase.com/docs/reference/javascript/auth-verifyotp), [PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [SSR guide](https://supabase.com/docs/guides/auth/server-side/creating-a-client) and [redirect rules](https://supabase.com/docs/guides/auth/redirect-urls).
