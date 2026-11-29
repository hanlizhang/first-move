import assert from "node:assert/strict";
import test from "node:test";
import { createLoopPlayback, createOneShotPlayback } from "./playback.ts";

test("leaving the foreground or closing a popup cancels a pending meow", async () => {
  let completeSeek!: () => void;
  let plays = 0;
  const playback = createOneShotPlayback({
    muted: true, volume: 0,
    pause() {},
    seekTo: () => new Promise<void>((resolve) => { completeSeek = resolve; }),
    play() { plays += 1; },
  }, () => assert.fail("unexpected error"));
  const pending = playback.play();
  playback.stop();
  completeSeek();
  await pending;
  assert.equal(plays, 0);
});

test("only the newest request plays when asynchronous seeks finish out of order", async () => {
  const seeks: (() => void)[] = [];
  let plays = 0;
  const playback = createOneShotPlayback({
    muted: true, volume: 0,
    pause() {},
    seekTo: () => new Promise<void>((resolve) => seeks.push(resolve)),
    play() { plays += 1; },
  }, () => assert.fail("unexpected error"));
  const first = playback.play();
  const second = playback.play();
  seeks[1]!();
  await second;
  seeks[0]!();
  await first;
  assert.equal(plays, 1);
});

test("native playback failures are contained rather than rejecting app actions", async () => {
  let errors = 0;
  const playback = createOneShotPlayback({
    muted: true, volume: 0,
    pause() { throw new Error("released player"); },
    async seekTo() { throw new Error("decode failed"); },
    play() { assert.fail("must not play"); },
  }, () => { errors += 1; });
  await assert.doesNotReject(playback.play());
  assert.equal(errors, 3);
});

test("stopped and completed meows stay muted if the native player resumes them", async () => {
  const player = { muted: false, volume: 1, playing: false,
    pause() { this.playing = false; }, async seekTo() {}, play() { this.playing = true; } };
  const playback = createOneShotPlayback(player, () => assert.fail("unexpected error"));
  await playback.play();
  assert.equal(player.muted, false);
  playback.reconcile(true, true);
  player.play(); // Simulate Expo's retained native interruption/foreground resume.
  assert.equal(player.muted, true);
  playback.reconcile(true, false);
  assert.equal(player.playing, false);
  await playback.play();
  playback.reconcile(false, false);
  assert.equal(player.muted, true);
});

test("turning off purring mutes native recovery until an explicit eligible start", () => {
  const player = { muted: false, volume: 1, loop: false, playing: false,
    pause() { this.playing = false; }, play() { this.playing = true; } };
  const playback = createLoopPlayback(player, () => assert.fail("unexpected error"));
  playback.start(0.25);
  assert.equal(player.muted, false);
  assert.equal(player.loop, true);
  assert.equal(player.volume, 0.25);
  playback.stop();
  player.play();
  assert.equal(player.muted, true);
  playback.stop();
  assert.equal(player.playing, false);
  playback.start(0.15);
  assert.equal(player.muted, false);
  assert.equal(player.volume, 0.15);
});
