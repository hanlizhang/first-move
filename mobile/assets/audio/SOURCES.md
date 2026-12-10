# Bundled cat sounds

Source pages and public previews retrieved on 2026-12-07; selected recordings integrated on 2026-12-08 after user audition approval. Both pages explicitly mark their recordings [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), permitting commercial use, modification and redistribution. Attribution is retained for provenance. The inputs below are public HQ MP3 previews, **not** the login-protected original WAV downloads. No account or runtime network request is needed to play the bundled assets.

| File | Recording and author | Input | Approved processing |
| --- | --- | --- | --- |
| `celebration-meow.mp3` | [Cat Meow1.wav — steffcaffrey, #262312](https://freesound.org/people/steffcaffrey/sounds/262312/). Author describes a male cat greeting, recorded with Zoom H4. | [Public HQ MP3](https://cdn.freesound.org/previews/262/262312_1844073-hq.mp3) | Preserve the complete decoded 0.617188-second sound and 44.1 kHz stereo channels. Linear 8 ms opening and 25 ms closing fades; linear gain −7.66 dB to the approved master, quantized to PCM16; encode with FFmpeg `libmp3lame -q:a 2`. No pitch change, EQ, denoising or compression. Existing player gain remains 0.45. |
| `focus-purr.wav` | [6_Cat, purr.wav — 16GPanskaZlochova_Eliska, #496275](https://freesound.org/people/16GPanskaZlochova_Eliska/sounds/496275/). Author labels the recording “Purr”; no recording-device details are given. | [Public HQ MP3](https://cdn.freesound.org/previews/496/496275_10774386-hq.mp3) | Approved **A-natural** candidate. Filter the source with `highpass=f=20:p=2,bass=g=-3:f=70:t=q:w=0.7,lowpass=f=4000:p=2`, then select 40.5–54.5 seconds. Preserve 48 kHz stereo; crossfade the last/first 1.5 seconds using the cosine equal-gain method below to produce a 12.5-second loop. Apply the approved candidate gain +14.38 dB and quantize to PCM16, then multiply those PCM samples by exactly 4 for the bundled asset. Existing default player gain 0.25 restores the approved candidate sample values exactly. |

## Loop and playback gain

For the purr segment `x` and crossfade length `n = 72,000` samples per channel, use `w = (1 - cos(linspace(0, pi, n))) / 2`. The loop is `concat(x[n:-n], x[-n:] * (1-w) + x[:n] * w)` with the same weights on both channels. There is no fade to silence at each loop boundary, time stretching, pitch shift, FFT denoising, compression or limiting. Only the audition's entire 60-second preview has an opening/closing fade; those fades are not in the bundled loop.

Do not copy the quiet audition file directly into the App: the player would attenuate it a second time. The purr asset's ×4 scaling compensates only for the unchanged 0.25 default volume. Settings still offer 0.15 / 0.25 / 0.4. The meow uses its approved master, followed by the unchanged 0.45 player volume. No preferences, lifecycle rules, silent-mode behavior or native permissions changed.

| Measurement | Bundled asset | Default playback |
| --- | --- | --- |
| Meow integrated loudness | −21.96 LUFS | −28.90 LUFS at 0.45 |
| Meow true peak | −14.92 dBTP | −21.86 dBTP at 0.45 |
| Purr integrated loudness (one loop) | −23.91 LUFS | −35.95 LUFS at 0.25 |
| Purr true peak | −8.38 dBTP | −20.42 dBTP at 0.25 |

Purr Soft / Gentle / Full playback measures −40.39 / −35.95 / −31.87 LUFS, with true peaks −24.86 / −20.42 / −16.34 dBTP. The approved 60-second A preview measures −35.86 LUFS; its small difference from a single loop is due to preview duration and whole-preview fades.

The derivatives were made locally with existing FFmpeg and Python/NumPy. Numeric checks cover decoding, no clipping, gain reproduction and loop transitions. Equal-gain crossfading retains gradual breathing-level changes; these checks do not establish perceptual seamlessness or replace iPhone speaker/headphone and native-loop acceptance.

## SHA-256 provenance

```text
2e0210b8f7cacada5a8190d987a1dac2088c73db7baa8cd060624007392ec7c9  input:262312_1844073-hq.mp3
1d79863d97d7bc675d1b0b79303988f42b9c9c5ceb109cc149c3810608a179c3  input:496275_10774386-hq.mp3
87bc4b0418f87fdcd6a0f950d9e906152c1788827bdfe9247320acbff8ffba44  approved:meow-master.wav
2447c850db9f43e12fc213c2d18e84bfb8df24617095f3083db060456a7a0fa5  approved:A-natural-loop.wav
e72661d9fdeaa613cddcc5aa70ae050cbd222b4c6d9fdf52e68d17ef1bd6d9d7  bundled:celebration-meow.mp3
30c498ace2a62a01763525fc3a5acc3ba7e089266452761e65b249eb05e6fc27  bundled:focus-purr.wav
```

The previous 2026-11-29 assets (#813113 and #473696) are superseded by these approved recordings. See [update verification](../../docs/AUDIO_ASSET_UPDATE_2026-12-08.md) for this change's checks and remaining device acceptance.
