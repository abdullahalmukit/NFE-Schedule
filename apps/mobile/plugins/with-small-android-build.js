// Smaller Android builds. Plain JavaScript: the Expo config loader does not
// compile TypeScript plugin files.
//
// - Phones only: real Android phones are ARM (64-bit, or 32-bit on older budget
//   phones); the x86 libraries only serve emulators and roughly doubled the APK.
// - R8 shrinks the Java/Kotlin code. (Resource shrinking stays off: it can drop
//   the images React Native loads by name from the JS bundle.)
// - GIF support is not used by the app.
// - Native libraries are stored compressed in the APK ("legacy packaging"):
//   a much smaller download; Android unpacks them once at install, so the app
//   runs the same (it only takes a little more space after install).
// Unused native modules (reanimated, worklets, gesture handler) are kept out
// by react-native.config.js.
const { withGradleProperties } = require("expo/config-plugins");

const PROPERTIES = {
  reactNativeArchitectures: "armeabi-v7a,arm64-v8a",
  "android.enableMinifyInReleaseBuilds": "true",
  "expo.gif.enabled": "false",
  "expo.useLegacyPackaging": "true",
};

module.exports = function withSmallAndroidBuild(config) {
  return withGradleProperties(config, (cfg) => {
    for (const [key, value] of Object.entries(PROPERTIES)) {
      const item = cfg.modResults.find((p) => p.type === "property" && p.key === key);
      if (item) item.value = value;
      else cfg.modResults.push({ type: "property", key, value });
    }
    return cfg;
  });
};
