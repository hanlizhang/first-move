# Web email sign-in

The Web App accepts an existing PKCE link or a code from a code-only email.
A mail scanner can redeem a single-use link before the browser reaches it.
Printing a code next to that same link can leave both unusable.
Changing the callback alone cannot recover a consumed link.

## Before enabling codes

1. Use a test project and a fixed test origin first. Check Auth → URL Configuration. In production, expect Site URL `https://firstmovestartsmall.com` and allow the exact redirect `https://firstmovestartsmall.com/auth/callback`. Keep existing mobile and account flows. Do not add a wildcard for arbitrary preview hosts.
2. Check **both** Confirm signup and Magic Link. The former covers the first request for a new address. Keep the existing subjects and bodies available for rollback. Check subjects, preheaders and text for link-only wording.
3. Review the [iOS 1.0.2 template and allowlist changes](../../mobile/docs/ios-1.0.2-email-otp.md) before making any changes. Keep the existing production subjects for compatibility with published iOS versions. Save the existing templates before replacing the complete HTML body. Copy only the contents of the linked file, from the first Go template condition through its final `{{ end }}`. Do not add Markdown fences or raw tags. The subjects below reflect the existing dashboard values.

| Supabase email | Subject | Body |
| --- | --- | --- |
| Confirm sign up | Confirm your email address | [confirm-signup.html](emails/confirm-signup.html) |
| Magic link or OTP | Your sign-in link | [magic-link.html](emails/magic-link.html) |

The Web and iOS 1.0.2 branches must have no sign-in URL, including hidden links. The new iOS code flow uses the exact allowlisted marker `firstmove://auth/ios-otp` for sign-in and deletion reauthentication. Preserve the fallback with `{{ .ConfirmationURL }}` for iOS 1.0.0 and 1.0.1 (`firstmove://auth/callback`) and other legacy destinations. Preview and test all branches in both templates before approval. No schema change is needed.

The Web form sends the latest code directly to Supabase with `verifyOtp` and `type: "email"`. A `token_hash` confirmation link would still need an explicit human confirmation step before verification to resist prefetch. This release does not redeem hashes on GET.

## Real inbox acceptance

Use only controlled mailboxes and synthetic tasks. Keep mail contents, screenshots of credentials, raw URLs, tokens and headers out of reports.

- Start on `/app` in a normal browser profile. Add a uniquely named guest task. Test one **unused** address and one **confirmed** address. Include a Microsoft 365 inbox with normal link protection enabled.
- **Link templates** — send once from Settings. Open only the latest email in a second tab in the same profile. Both tabs should show signed-in state when focused. Reload each and confirm the same account. A different isolated browser, an expired or reused link, and a success URL without a session must show a recoverable error. Do not send multiple emails during this check.
- **Code-only templates** — keep the requesting tab open, read the email on any device and enter the digits in *Verification code* directly under the email. Check that the field appears and receives focus after *Send code*, preserves leading zeros and clears when changing the email address. Check that an incorrect code fails, the correct one signs in, and reloading preserves the session. Check a used code cannot sign in again. Test the iOS template separately.
- In both cases verify the original guest task, points and planning data. Do not choose import or cloud replacement for this check. Verify sign-out, reload, and a different test account in a separate profile. The first account's cloud data must stay private.
- In Supabase compare events by time and outcome only. PKCE requires successful verification **and** a token exchange. Code entry returns the session on verification. Both require successful user restoration on `/app`. Confirmation alone is insufficient.

See Supabase's [email prefetching guidance](https://supabase.com/docs/guides/auth/auth-email-templates#email-prefetching), [passwordless email guide](https://supabase.com/docs/guides/auth/auth-email-passwordless), [verifyOtp reference](https://supabase.com/docs/reference/javascript/auth-verifyotp), [PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [SSR guide](https://supabase.com/docs/guides/auth/server-side/creating-a-client) and [redirect rules](https://supabase.com/docs/guides/auth/redirect-urls).
