// Config-Plugin: Release-Builds nie mit dem öffentlichen Debug-Keystore signieren.
//
// "expo prebuild" erzeugt standardmäßig `signingConfig signingConfigs.debug` für
// Release-Builds. Dieses Plugin ersetzt das:
// - EAS Build setzt seine eigenen Credentials automatisch (eas-build-inject-android-credentials.gradle).
// - Lokal wird nur signiert, wenn DORROO_UPLOAD_STORE_FILE, DORROO_UPLOAD_STORE_PASSWORD,
//   DORROO_UPLOAD_KEY_ALIAS und DORROO_UPLOAD_KEY_PASSWORD gesetzt sind
//   (z. B. in ~/.gradle/gradle.properties, nie im Repo). Sonst entsteht ein unsigniertes APK.
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_SIGNING_CONFIG = `
        // Eigener Release-Schlüssel, nur wenn er lokal konfiguriert ist (withReleaseSigning)
        if (project.hasProperty('DORROO_UPLOAD_STORE_FILE')) {
            release {
                storeFile file(DORROO_UPLOAD_STORE_FILE)
                storePassword DORROO_UPLOAD_STORE_PASSWORD
                keyAlias DORROO_UPLOAD_KEY_ALIAS
                keyPassword DORROO_UPLOAD_KEY_PASSWORD
            }
        }`;

const RELEASE_SIGNING_USAGE = `// Release-Builds werden nie mit dem Debug-Keystore signiert (withReleaseSigning).
            if (project.hasProperty('DORROO_UPLOAD_STORE_FILE')) {
                signingConfig signingConfigs.release
            }`;

function applyReleaseSigning(contents) {
  if (contents.includes('withReleaseSigning')) return contents;

  const debugConfig = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/;
  if (!debugConfig.test(contents)) {
    throw new Error('withReleaseSigning: signingConfigs.debug nicht in app/build.gradle gefunden');
  }
  let next = contents.replace(debugConfig, `$1${RELEASE_SIGNING_CONFIG}`);

  const releaseUsesDebug =
    /(release\s*\{\s*)(?:\/\/[^\n]*\n\s*)*signingConfig signingConfigs\.debug/;
  if (!releaseUsesDebug.test(next)) {
    throw new Error('withReleaseSigning: Release-Signierung in app/build.gradle nicht gefunden');
  }
  next = next.replace(releaseUsesDebug, `$1${RELEASE_SIGNING_USAGE}`);
  return next;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withReleaseSigning: nur Groovy-build.gradle wird unterstützt');
    }
    cfg.modResults.contents = applyReleaseSigning(cfg.modResults.contents);
    return cfg;
  });
};
