// Copyright (c) Meta Platforms, Inc. and affiliates.

// The seam a host adapter (a framework's config plugin) reads from this package (`./internal/config-plugin`, internal.js): every name the adapter uses is
// there with the right type, and loading it pulls in no framework. A failure here means the adapter of the same release
// breaks: change both packages together and bump SURFACE.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const host = require('./internal');

test('the seam names this copy and its revision, and package.json exports it at ./internal/config-plugin', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8'));
  assert.equal(host.SURFACE, 3);
  assert.equal(host.name, pkg.name);
  assert.equal(host.version, pkg.version);
  assert.equal(host.packageRoot, path.resolve(__dirname, '..', '..'));
  assert.deepEqual(pkg.exports['./internal/config-plugin'], {types: './platform/plugin/internal.d.ts', default: './platform/plugin/internal.js'});
  assert.equal(typeof host.applyPodfile, 'function', 'the helpers at the top level too');
});

test('every function and value a host adapter reads is there', () => {
  const names = ['applyInfoPlist', 'applyPrivacyManifest', 'applyPodfile', 'applyGradleProperties', 'applyAndroidManifest', 'extensionNotices', 'normalize', 'packageOptions', 'declarations', 'installedName'];
  for (const name of names) {
    assert.equal(typeof host.plugin[name], 'function', `plugin.${name}`);
  }
  for (const name of ['PACKAGE', 'NETWORK_CONFIG', 'NETWORK_CONFIG_XML', 'PODFILE_MARK', 'CAPABILITY_LISTING']) assert.equal(typeof host.plugin[name], 'string', `plugin.${name}`);
  assert.ok(Array.isArray(host.plugin.CAPABILITIES) && host.plugin.CAPABILITIES.length > 0);
  for (const name of ['isSwiftPackageProject', 'linkCapabilities']) assert.equal(typeof host.swiftpm[name], 'function', `swiftpm.${name}`);
  assert.equal(typeof host.swiftpm.SPM_MARKER, 'string');
  assert.equal(typeof host.shell.manifest.normalizeShell, 'function');
  for (const name of ['resolveFonts', 'resolveResources']) assert.equal(typeof host.shell.index[name], 'function', `shell.index.${name}`);
  for (const name of ['deriveFontRegistry', 'launchFontNames']) assert.equal(typeof host.shell.fonts[name], 'function', `shell.fonts.${name}`);
  assert.equal(typeof host.shell.icon.deriveIcons, 'function');
  assert.equal(typeof host.shell.index.write, 'function');
  assert.equal(typeof host.shell.index.ENTRY_DIR, 'string');
  assert.equal(typeof host.shell.format.parsePlist, 'function');
  assert.equal(typeof host.shell.android.DATA_EXTRACTION_RULES, 'string');
  assert.equal(typeof host.shell.android.DATA_EXTRACTION_RULES_XML, 'string');
});

test('the package is no config plugin, and the surface loads nothing from outside the package', () => {
  const root = host.packageRoot;
  assert.equal(fs.existsSync(path.join(root, 'app.plugin.js')), false, 'no config plugin entry in the core package');
  const real = fs.realpathSync(root);
  const outside = Object.keys(require.cache).filter(file => !fs.realpathSync(file).startsWith(real + path.sep));
  assert.deepEqual(outside, [], 'the seam loads only this package\'s own files (and Node built-ins)');
});
