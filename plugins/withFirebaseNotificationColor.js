// Config-Plugin: Manifest-Konflikt zwischen expo-notifications und
// @react-native-firebase/messaging beheben.
//
// Beide setzen <meta-data android:name="com.google.firebase.messaging.default_notification_color">.
// expo-notifications nutzt @color/notification_icon_color (aus app.json), RNFirebase @color/white.
// Ohne tools:replace bricht der Manifest-Merger den Release-Build ab.
const { withAndroidManifest } = require('expo/config-plugins');

const META_NAMES = [
  'com.google.firebase.messaging.default_notification_color',
];

module.exports = function withFirebaseNotificationColor(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$ = manifest.$ || {};
    manifest.$['xmlns:tools'] = manifest.$['xmlns:tools'] || 'http://schemas.android.com/tools';

    const app = manifest.application && manifest.application[0];
    if (!app || !app['meta-data']) return cfg;

    for (const meta of app['meta-data']) {
      if (META_NAMES.includes(meta.$['android:name']) && meta.$['android:resource']) {
        const existing = (meta.$['tools:replace'] || '').split(',').filter(Boolean);
        if (!existing.includes('android:resource')) existing.push('android:resource');
        meta.$['tools:replace'] = existing.join(',');
      }
    }
    return cfg;
  });
};
