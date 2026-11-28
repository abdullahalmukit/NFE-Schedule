// Native modules that arrive only as peer dependencies of expo-router and
// expo-modules-core (drawer, gestures, animations) and are never used by the
// app: not linked, so their native libraries stay out of the APK.
// Before adding a screen that imports one of them, remove it from this list.
const unused = ["react-native-reanimated", "react-native-worklets", "react-native-gesture-handler"];

module.exports = {
  dependencies: Object.fromEntries(
    unused.map((name) => [name, { platforms: { android: null, ios: null } }]),
  ),
};
