# Approved audio asset update — 2026-12-08

Historical sound-only validation record. The owner subsequently approved combining these assets with localization in one iOS 1.0.1 (3) release PR. See [the current release checks](RELEASE_1_0_1_CHECKS_2026-12-10.txt) for the combined candidate's validation and device acceptance status.

The user approved Cat Meow1 (#262312) for existing full-screen celebrations and the A-natural purr candidate (#496275) for eligible foreground Focus sessions. This update replaces only the bundled sound files and their source documentation. No player, preference, Focus, reward, authentication, sync, Web, release-profile or version logic is changed.

## Changed files

- `mobile/assets/audio/celebration-meow.mp3`: selected 0.617-second meow, with gentle boundary fades and the approved master loudness.
- `mobile/assets/audio/focus-purr.wav`: approved A-natural 12.5-second stereo PCM loop, scaled so the existing 0.25 default player gain reproduces the approved candidate exactly.
- `mobile/assets/audio/SOURCES.md`: CC0 source links, actual MP3 preview provenance, processing recipe, hashes and measured playback levels.
- This validation record.

## Checks

- Both audio assets decode; no clipping. Purr default gain restores every approved candidate PCM sample exactly. Meow default playback measures −28.90 LUFS; purr default playback measures −35.95 LUFS.
- `npm run lint` and `npm run type-check`: passed.
- `npm test`: 325/325 passed, no failures, skipped or cancelled cases; existing audio policy/playback coverage remains unchanged.
- `npm run validate:release-config`: passed for public and introspected Expo config, including no microphone permission or audio background mode.
- `EXPO_NO_DOTENV=1 EXPO_OFFLINE=1 ./node_modules/.bin/expo export --platform ios`: passed. SHA-256 verification confirms the exported assets exactly match both newly approved bundled files. This is an iOS JavaScript/Hermes/assets export, not a signed native build.
- `git diff --check`: passed.
- Release identity remains `1.0.0 (2)`; current App Store Connect version/build is not inferred from the repository.

## Remaining iPhone acceptance

Check the default-off switches and persistence, one-shot celebration behavior, all three purr volumes, at least three native loop repetitions, pause/resume/stop/countdown expiry, foreground/background/lock transitions, silent mode, headphones/Bluetooth disconnection and audio interruptions. The waveform's gentle breathing-level changes are intentional; comfort and native loop transitions still require physical-device listening.

## Release responsibility

The owner performs EAS production builds, selects and submits the exact build to TestFlight, and decides whether to submit App Review. This update does not authorize the agent to log in to Apple, alter signing credentials, build/upload a native binary, merge a PR, change prices/regions or release the App. Localization is a separate change and requires review of its copy inventory and implementation plan before code changes.

No global tools were installed. Existing audition artifacts remain outside the repository; temporary verification data and previous asset backups are under `/tmp/first-move-approved-audio-20261208`.
