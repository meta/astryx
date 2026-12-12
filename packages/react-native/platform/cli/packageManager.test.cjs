// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app's package manager and its commands (platform/cli/packageManager.js): what decides it, in order, and each
// manager's install/run lines. `node --test platform/cli/packageManager.test.cjs`. Fixtures are temporary folders.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');

const pm = require('./packageManager');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-pm-'));
}

test('the managers in Astryx\'s order (npm, pnpm, yarn), npm the default; each one\'s commands', () => {
  assert.deepEqual(pm.PACKAGE_MANAGERS, ['npm', 'pnpm', 'yarn']);
  assert.equal(pm.DEFAULT_PACKAGE_MANAGER, 'npm');
  assert.deepEqual(pm.commandsFor('npm'), {name: 'npm', install: 'npm install', frozen: 'npm ci', add: 'npm install', addDev: 'npm install -D', exec: 'npx', run: 'npm run', offline: 'npm ci --offline'});
  assert.deepEqual(pm.commandsFor('pnpm'), {name: 'pnpm', install: 'pnpm install', frozen: 'pnpm install --frozen-lockfile', add: 'pnpm add', addDev: 'pnpm add -D', exec: 'pnpm exec', run: 'pnpm run', offline: 'pnpm install --offline'});
  assert.deepEqual(pm.commandsFor('yarn'), {name: 'yarn', install: 'yarn install', frozen: 'yarn install --frozen-lockfile', add: 'yarn add', addDev: 'yarn add -D', exec: 'yarn', run: 'yarn', offline: 'yarn install --offline'});
  assert.equal(pm.commandsFor('bun'), pm.COMMANDS.npm, 'anything else gets npm\'s');
  for (const name of pm.PACKAGE_MANAGERS) for (const command of Object.values(pm.commandsFor(name))) assert.doesNotMatch(command, name === 'npm' ? /pnpm|yarn/ : /(^|[^p])npm\b|npx/, `${name}: ${command}`);
});

test('each lockfile or workspace file names its manager; the packageManager field comes first', () => {
  for (const [file, name] of [['pnpm-lock.yaml', 'pnpm'], ['pnpm-workspace.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['.yarnrc.yml', 'yarn'], ['package-lock.json', 'npm'], ['npm-shrinkwrap.json', 'npm']]) {
    const dir = tmp();
    fs.writeFileSync(path.join(dir, 'package.json'), '{}');
    fs.writeFileSync(path.join(dir, file), '');
    assert.deepEqual(pm.detectPackageManager(dir, {env: {}}), {name, source: path.join(dir, file)}, file);
    assert.equal(pm.appCommands(dir, {env: {}}).name, name);
  }
  const fielded = tmp();
  fs.writeFileSync(path.join(fielded, 'package.json'), JSON.stringify({packageManager: 'pnpm@11.10.0+sha512.abc'}));
  fs.writeFileSync(path.join(fielded, 'package-lock.json'), '');
  assert.deepEqual(pm.detectPackageManager(fielded, {env: {}}), {name: 'pnpm', source: `${path.join(fielded, 'package.json')} packageManager`});
  assert.equal(pm.fromPackageManagerField('yarn@4.5.0'), 'yarn');
  assert.equal(pm.fromPackageManagerField('bun@1.2.0'), null);
  assert.equal(pm.fromPackageManagerField(undefined), null);
});

test('a workspace\'s lockfile at its root decides for an app below it; with none anywhere, the manager running this process, else npm', () => {
  const workspace = tmp();
  fs.writeFileSync(path.join(workspace, 'pnpm-workspace.yaml'), 'packages:\n  - apps/*\n');
  const app = path.join(workspace, 'apps', 'notes');
  fs.mkdirSync(app, {recursive: true});
  fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({name: 'notes'}));
  assert.equal(pm.detectPackageManager(app, {env: {}}).name, 'pnpm');
  // The app's own marker wins over the workspace's.
  fs.writeFileSync(path.join(app, 'yarn.lock'), '');
  assert.equal(pm.detectPackageManager(app, {env: {}}).name, 'yarn');
  // No folder: the user agent npm, pnpm and yarn all set; else npm.
  assert.deepEqual(pm.detectPackageManager(null, {env: {npm_config_user_agent: 'pnpm/11.10.0 npm/? node/v24.20.0 linux x64'}}), {name: 'pnpm', source: 'npm_config_user_agent'});
  assert.deepEqual(pm.detectPackageManager(null, {env: {npm_config_user_agent: 'yarn/1.22.22 npm/? node/v22.13.0'}}), {name: 'yarn', source: 'npm_config_user_agent'});
  assert.deepEqual(pm.detectPackageManager(null, {env: {}}), {name: 'npm', source: 'default'});
  assert.equal(pm.fromUserAgent('bun/1.2.0'), null);
});
