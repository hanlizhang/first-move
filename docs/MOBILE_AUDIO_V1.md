# Mobile sounds v1

Implemented locally on 2026-11-29 following the user's approval of foreground-only sound. The user subsequently authorized an isolated GitHub branch/PR, version verification, native production build and TestFlight upload. App Review, public release and pricing changes are not authorized by this workflow.

## User-visible behavior

- Settings → Sounds has independent **Celebration meow** and **Focus purring** switches. Both default off, are optional, and remember choices on this device. Purring offers Soft / Gentle / Full volume choices.
- A short meow accompanies each existing full-screen celebration/milestone once. Compact coin toasts, ordinary alerts, and reopening an old celebration remain silent. Merged rewards use their existing presentation identity.
- The purr loops while the current workspace has a running Countdown or Stopwatch. A Focus session may keep purring while navigating inside the App. Pause, stop, cancel, an expired countdown, unavailable workspace, or disabling the switch stops it.
- Locking the phone or leaving the App stops sound. Returning may resume purring only for a still-running, unexpired session. Old meows do not resume.
- Audio respects iOS silent mode and mixes with other audio. The implementation neither records nor requests microphone access, and does not enable background audio. Errors leave timers and progress usable.

## Files and boundaries

| Area | Files / purpose |
| --- | --- |
| Policy | `mobile/src/audio/policy.ts` and tests: default preferences, safe parsing, expiry checks, bounded celebration deduplication. |
| Native playback | `mobile/src/audio/playback.ts` and tests: cancel pending seeks, mute before stopping, prevent stale native recovery from sounding. |
| Lifecycle/storage | `mobile/src/audio/sound-provider.tsx`: bundled Expo Audio players, local AsyncStorage preferences, foreground handling and persistence. |
| Focus integration | `mobile/src/audio/focus-sound-bridge.tsx`: reads the active editable workspace and session only. |
| UI integration | `mobile/src/components/sound-settings-panel.tsx`, Settings, root layout and existing celebration provider. |
| Assets | `mobile/assets/audio/`: a real CC0 meow and a 15-second purr loop; see [source/license record](../mobile/assets/audio/SOURCES.md). Total size is about 1.33 MB. |
| Native config | `mobile/package.json`, lockfile, `mobile/app.json`: Expo SDK-matched `expo-audio ~57.0.5`; recording and background plugin defaults explicitly disabled. Release-config validation also checks generated iOS/Android capabilities. |

No Focus/reward mutations, cloud preference fields, SQL, auth callbacks, RevenueCat, Web flows, analytics, or pricing changes. Sound preferences are device settings shared across guest/account use; they contain no account IDs and never enter sync snapshots. Hearts/Bond and AI remain deferred. Web marketing changes are excluded from the audio PR.

## Verification

Final local validation:

- `npm run lint` and `npm run type-check` in `/mobile`: passed.
- `npm test` in `/mobile`: **325/325 passed**, including 16 sound policy/playback cases covering defaults, expiry, cancelled seeks, stale native recovery, and unchanged cloud session refreshes.
- `npm run validate:release-config`: passed both public and introspected Expo configurations; no microphone permission or audio background mode, and no Android recording/background audio permissions.
- `EXPO_OFFLINE=1 npx expo export --platform ios`: passed; Hermes production bundle and both sound assets exported. SHA-256 comparison confirms the export contains the current processed audio files.
- `git diff --check`: passed.

The export validates iOS JavaScript/assets, not native compilation, signing, TestFlight installation, or physical playback. Expo Audio adds native code, so an old development client must be rebuilt; this cannot be released only as JavaScript to a binary lacking the module. No sound has yet been accepted on a physical iPhone.

The initial implementation only created temporary downloaded source audio/HTML, intermediate audio, and validation logs under `/tmp`, plus normal tool caches outside the repository. No global tools were installed or changed. It did not perform a native build or TestFlight upload. The authorized release preparation tracks GitHub publication, native build success, and TestFlight upload as separate outcomes; none can be inferred from the export check above.

## Native build before device acceptance

1. Check App Store Connect's current version and latest build, then confirm the next version/build; do not assume the repository's historical `1.0.0 (2)` is current remotely. Update `mobile/app.json` and matching release checks only after verification.
2. Check EAS `production` environment and existing iOS distribution signing for `app.firstmove.mobile`. If account login, two-factor approval, or new authorization is required, stop and ask the owner to complete that step.
3. Use the existing EAS `production` profile to produce a signed iOS binary, then upload that exact build to TestFlight. A successful build alone is not a successful upload. Do not submit App Review or publish.
4. The owner installs the uploaded build through TestFlight and performs the checks below. Any fixes requiring another binary must be tested on the replacement build.

## Required device acceptance before release

1. New install: both switches off; enable each, restart, and verify persistence and guest/account use.
2. Complete a First Move and trigger a milestone: one short meow per full-screen popup; no duplicate on merged rewards, dismiss, or background/return; small reward toasts stay silent.
3. Run Countdown and Stopwatch; pause/resume/stop/cancel, navigate between App tabs, and verify purr eligibility. Let Countdown expire on another tab and while locked; return without an obsolete purr.
4. Test all three purr volumes on iPhone speaker and headphones for at least three loops. Confirm a gentle meow and no distracting loop seam. Adjust bundled audio only if needed.
5. Test silent mode, another audio app, phone/audio interruptions, unplugging headphones, and Bluetooth disconnection. In particular: unplug → turn sound off → background/foreground must stay silent. Disabling while a meow seek is pending must not play later.
6. Switch account/workspace and test offline recovery; verify timers, celebrations, rewards, auth and sync remain unchanged. Check larger text and VoiceOver on the two switches and volume choices.

Passing these checks does not authorize App Review or public release. Those steps, Landing deployment and any free-price experiment require a later release decision. The existing CC0 sounds can be used for this TestFlight; an owner-recorded cat voice can replace them after source and listening checks without changing the feature design.
