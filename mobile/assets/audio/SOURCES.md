# Bundled cat sounds

Retrieved 2026-11-29. Both source pages explicitly license the recordings under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), permitting commercial reuse, modification and redistribution. Attribution is retained here for provenance. No Freesound account or runtime connection is needed: the processed files ship inside the App.

| File | Recording and author | Download used | Processing |
| --- | --- | --- | --- |
| `celebration-meow.mp3` | [Cat Meowing — qubodup, #813113](https://freesound.org/people/qubodup/sounds/813113/). The source describes its own CC0 derivative of tuberatanka's “cat meow II”. | [Public high-quality MP3 preview](https://cdn.freesound.org/previews/813/813113_71257-hq.mp3) | Retain the 0.599-second meow; 10 ms opening/50 ms closing fades; loudness target −22 LUFS and −6 dBTP ceiling; mono 44.1 kHz VBR MP3. Encoded container duration is about 0.627 seconds. Playback gain is 0.45. |
| `focus-purr.wav` | [Cat Purring.wav — Joao_Janz, #473696](https://freesound.org/people/Joao_Janz/sounds/473696/). A recording of the author's cat resting. | [Public high-quality MP3 preview](https://cdn.freesound.org/previews/473/473696_9961300-hq.mp3) | Select 0.5–16.5 seconds; mono; high-pass 35 Hz/low-pass 2,400 Hz; loudness target −24 LUFS with −7 dBTP ceiling. Crossfade the last and first second with equal-power curves, then append that seam to the middle 14 seconds for a 15-second circular loop. Store 44.1 kHz 16-bit PCM WAV to avoid introducing another lossy encode or encoder padding. Default playback gain is 0.25 (choices 0.15/0.25/0.4). |

Derivatives were made locally using the already installed FFmpeg and Python standard library. Source previews were downloaded into `/tmp`; no original login-protected download or unrelated site material is included. The purr's final measured peak is −7.00 dBFS; its loop boundary step is 34/32768. Actual native loop smoothness and speaker/headphone loudness still require iPhone listening acceptance.

SHA-256 of shipped files:

```text
51b5f7cc7dbeb14def5c8cbf3f624c3526eb0b3414de9b24e1ccdd2f0e8b4c0d  celebration-meow.mp3
14ce403c6af550acae20cf515ebc99f17ded50a37f837671a72bdb656872e986  focus-purr.wav
```
