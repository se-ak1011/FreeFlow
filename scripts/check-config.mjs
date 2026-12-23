// Validates the Expo and EAS configuration.
//   node scripts/check-config.mjs                 every variant resolves and is distinct
//   node scripts/check-config.mjs --build         also ready for an EAS build
//   node scripts/check-config.mjs --submit ios    also ready for store submission (ios, android or all)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const problems = [];
const eas = JSON.parse(readFileSync('eas.json', 'utf8'));
const seen = new Map();
let config;

for (const variant of ['development', 'preview', 'production']) {
  const output = execFileSync('npx', ['expo', 'config', '--type', 'public', '--json'], {
    env: { ...process.env, APP_VARIANT: variant }, encoding: 'utf8', shell: process.platform === 'win32',
  });
  config = JSON.parse(output.slice(output.indexOf('{')));
  for (const id of [`ios:${config.ios?.bundleIdentifier}`, `android:${config.android?.package}`, `scheme:${config.scheme}`]) {
    if (id.endsWith('undefined')) problems.push(`${variant}: missing ${id.split(':')[0]} identifier`);
    if (seen.has(id)) problems.push(`${variant} and ${seen.get(id)} share ${id}, so they cannot be installed side by side`);
    seen.set(id, variant);
  }
  if (eas.build[variant]?.env?.APP_VARIANT !== variant) problems.push(`eas.json: profile "${variant}" must set APP_VARIANT to "${variant}"`);
  if (eas.build[variant]?.environment !== variant) problems.push(`eas.json: profile "${variant}" must use the "${variant}" EAS environment`);
}
if (config.name !== 'Free-Flow') problems.push(`The production app is named "${config.name}" instead of Free-Flow`);
for (const file of [config.icon, config.android.adaptiveIcon.foregroundImage, config.android.adaptiveIcon.monochromeImage]) {
  if (!existsSync(file)) problems.push(`Missing image ${file}`);
}

const args = process.argv.slice(2);
const target = args[args.indexOf('--submit') + 1];
const submitting = args.includes('--submit');
if ((args.includes('--build') || submitting) && !config.extra?.eas?.projectId) {
  problems.push('No EAS project linked. Run "npx eas-cli init" and put the project ID in app.json under expo.extra.eas.projectId');
}
if (submitting && target !== 'android' && !eas.submit.production.ios.ascAppId) {
  problems.push('eas.json: set submit.production.ios.ascAppId to the Apple ID number of the app in App Store Connect');
}

if (problems.length) {
  console.error(problems.map((p) => `- ${p}`).join('\n'));
  process.exit(1);
}
console.log('Configuration is valid for development, preview and production.');
