const { withProjectBuildGradle } = require('expo/config-plugins');

// The Android parts of Expo's modules come with their npm packages. Gradle asks the internet for them first all the same,
// and when Maven Central is busy (429) it gives up instead of looking further. This makes it look only where they are.
const filter = `
allprojects {
  repositories.withType(MavenArtifactRepository).configureEach { repo ->
    if (repo.url.scheme in ['http', 'https']) {
      repo.content {
        excludeGroup('host.exp.exponent')
        excludeGroupByRegex('expo\\\\.modules\\\\..*')
      }
    }
  }
}
`;

module.exports = (config) => withProjectBuildGradle(config, (mod) => {
  if (mod.modResults.language !== 'groovy') throw new Error('android/build.gradle is no longer Groovy: update plugins/local-expo-modules.js');
  // Before anything else that adds places to look.
  const start = 'allprojects {';
  if (!mod.modResults.contents.includes(start)) throw new Error('No allprojects in android/build.gradle: update plugins/local-expo-modules.js');
  mod.modResults.contents = mod.modResults.contents.replace(start, () => `${filter.trim()}\n\n${start}`);
  return mod;
});
