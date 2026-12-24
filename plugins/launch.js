const { AndroidConfig, withAndroidManifest, withAndroidStyles, withAppBuildGradle } = require('expo/config-plugins');

/** A plain dark launch screen, so the icon opens straight into the app with no white flash. */
const withLaunchScreen = (config) =>
  withAndroidStyles(config, (result) => {
    const parent = { name: 'Theme.App.SplashScreen', parent: 'AppTheme' };
    for (const [name, value] of [
      ['android:windowSplashScreenBackground', '#0c0b11'],
      ['android:windowBackground', '#0c0b11'],
    ]) {
      result.modResults = AndroidConfig.Styles.assignStylesValue(result.modResults, {
        add: true,
        parent,
        name,
        value,
        targetApi: name.includes('Splash') ? '31' : undefined,
      });
    }
    return result;
  });

/** Drops library components the app never uses, and refuses unencrypted traffic outright. */
const withLeanManifest = (config) =>
  withAndroidManifest(config, (result) => {
    const { manifest } = AndroidConfig.Manifest.ensureToolsAvailable(result.modResults);
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow({ manifest });
    app.$['android:usesCleartextTraffic'] = 'false';
    const drop = (tag, name) => {
      app[tag] = (app[tag] ?? []).filter((item) => item.$['android:name'] !== name);
      app[tag].push({ $: { 'android:name': name, 'tools:node': 'remove' } });
    };
    drop('activity', 'androidx.media3.session.BluetoothValidationActivity');
    drop('provider', 'expo.modules.filesystem.FileSystemFileProvider');
    return result;
  });

/** Signs releases with your own key when android-key/key.properties exists (see LAUNCH.md). */
const withReleaseKey = (config) =>
  withAppBuildGradle(config, (result) => {
    let text = result.modResults.contents;
    if (text.includes('musicMaxKey')) return result;
    const once = (from, to) => {
      if (!text.includes(from)) throw new Error(`launch plugin: build.gradle no longer contains "${from}"`);
      text = text.replace(from, to);
    };
    once(
      'android {',
      `def musicMaxKey = new Properties()
def musicMaxKeyFile = rootProject.file('../android-key/key.properties')
if (musicMaxKeyFile.exists()) musicMaxKeyFile.withInputStream { musicMaxKey.load(it) }

android {`
    );
    once(
      'signingConfigs {',
      `signingConfigs {
        if (musicMaxKeyFile.exists()) {
            release {
                storeFile rootProject.file('../android-key/' + musicMaxKey['storeFile'])
                storePassword musicMaxKey['storePassword']
                keyAlias musicMaxKey['keyAlias']
                keyPassword musicMaxKey['storePassword']
            }
        }`
    );
    text = text.replace(
      /(release \{\s*\/\/ Caution![^\n]*\n[^\n]*\n\s*)signingConfig signingConfigs\.debug/,
      '$1signingConfig musicMaxKeyFile.exists() ? signingConfigs.release : signingConfigs.debug'
    );
    if (!text.includes('? signingConfigs.release')) throw new Error('launch plugin: release signing not found');
    result.modResults.contents = text;
    return result;
  });

module.exports = (config) => withReleaseKey(withLeanManifest(withLaunchScreen(config)));
