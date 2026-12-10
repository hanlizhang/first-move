import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const mobileRoot = fileURLToPath(new URL("../", import.meta.url));
const environment = { ...process.env, EXPO_NO_DOTENV: "1", EXPO_OFFLINE: "1" };
const expo = fileURLToPath(new URL("../node_modules/expo/bin/cli", import.meta.url));

for (const type of ["public", "introspect"]) {
  const config = JSON.parse(execFileSync(process.execPath, [expo, "config", "--type", type, "--json"], {
    cwd: mobileRoot,
    env: environment,
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  }));
  assert.equal(config.name, "First Move: Start Small");
  assert.equal(config.scheme, "firstmove");
  assert.equal(config.version, "1.0.1");
  assert.equal(config.ios.bundleIdentifier, "app.firstmove.mobile");
  assert.equal(config.ios.buildNumber, "3");
  assert.equal(config.ios.supportsTablet, false);
  assert.equal(config.ios.icon, "./assets/images/icon.png");
  assert.doesNotMatch(JSON.stringify(config), /revenuecat|react-native-purchases|expo-image-picker|expo-image-manipulator|NSCameraUsageDescription|NSPhotoLibrary|NSMicrophoneUsageDescription|NSUserTrackingUsageDescription/i);
  if (type === "introspect") {
    const ios = config._internal.modResults.ios;
    assert.equal(ios.infoPlist.CFBundleVersion, "3");
    assert.equal(ios.infoPlist.CFBundleShortVersionString, "1.0.1");
    assert.deepEqual([...ios.infoPlist.CFBundleLocalizations].sort(), ["en", "zh-Hans"].sort());
    assert.ok(ios.infoPlist.CFBundleURLTypes.some((entry) => entry.CFBundleURLSchemes.includes("firstmove")));
    assert.doesNotMatch(JSON.stringify(ios.entitlements), /payments|purchase|storekit/i);
    assert.ok(!ios.infoPlist.UIBackgroundModes?.includes("audio"), "Sounds must remain foreground-only");
    const androidManifest = JSON.stringify(config._internal.modResults.android.manifest);
    assert.doesNotMatch(androidManifest, /android\.permission\.RECORD_AUDIO|FOREGROUND_SERVICE_MEDIA_PLAYBACK|FOREGROUND_SERVICE_MICROPHONE/);
  }
  console.log(`Expo ${type}: paid iPhone 1.0.1 (3) identity, language, and permission checks passed.`);
}
