'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const java = fs.readFileSync(path.join(root, 'src/native-android/PKMSVVUpdater.java'), 'utf8');
const ui = fs.readFileSync(path.join(root, 'src/pkmsvv-app-updates.js'), 'utf8');

test('Android updater retains signed feed and APK certificate checks', () => {
  assert.match(java, /private JSONObject verify\(JSONObject e\)/);
  assert.match(java, /private void validateApk\(\)/);
  assert.match(java, /androidCertificateSha256/);
  assert.match(java, /FLAG_GRANT_READ_URI_PERMISSION/);
});
test('Installer status is not treated as success until installed version is checked', () => {
  assert.match(java, /"installer"\.equals\(installStage\).*installedCode\(\)>=manifest\.getLong\("build"\)/);
  assert.match(java, /installStage="installed"/);
  assert.match(java, /installStage="installer"/);
});
test('Android permission and API diagnostics are exposed', () => {
  assert.match(java, /s\.put\("androidSdk",Build\.VERSION\.SDK_INT\)/);
  assert.match(java, /s\.put\("installPermissionGranted"/);
  assert.match(ui, /state\.androidSdk/);
  assert.match(ui, /state\.installPermissionGranted/);
});
test('Updater UI follows light 4.1 palette without dark legacy panel', () => {
  assert.match(ui, /background:#f7fbff;color:#21394b/);
  assert.doesNotMatch(ui, /background:#174650/);
});
