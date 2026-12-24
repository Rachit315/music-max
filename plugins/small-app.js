const { withGradleProperties } = require('expo/config-plugins');

// Keeps the download small: compressed native code, no unused image decoders or resources.
const settings = {
  'expo.useLegacyPackaging': 'true',
  'expo.gif.enabled': 'false',
  'expo.webp.enabled': 'false',
  'android.enableShrinkResourcesInReleaseBuilds': 'true',
  // Real phones, old and new. Stores send each phone only the half it needs.
  reactNativeArchitectures: 'armeabi-v7a,arm64-v8a',
};

module.exports = (config) =>
  withGradleProperties(config, (result) => {
    for (const [key, value] of Object.entries(settings)) {
      const existing = result.modResults.find((item) => item.type === 'property' && item.key === key);
      if (existing) existing.value = value;
      else result.modResults.push({ type: 'property', key, value });
    }
    return result;
  });
