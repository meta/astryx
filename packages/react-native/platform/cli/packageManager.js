// Copyright (c) Meta Platforms, Inc. and affiliates.

// The package manager an app uses, and that manager's commands, for every install or run hint the CLI and the shell
// generator print (`doctor`'s fixes, a missing react-native, the pre-entry's data): a pnpm
// app is told `pnpm install`, never `npm ci`. The supported managers in Astryx's order (meta/astryx's README offers
// npm, then pnpm, then yarn); npm stays the default.
//
// Detection, first match wins, from the app folder up to the filesystem root (a workspace keeps its lockfile at its
// root): package.json `packageManager` (`pnpm@11.10.0`), then a lockfile or workspace file in the same folder
// (pnpm-lock.yaml / pnpm-workspace.yaml → pnpm, yarn.lock / .yarnrc.yml → yarn, package-lock.json /
// npm-shrinkwrap.json → npm); with none anywhere, the manager that runs this process (`npm_config_user_agent`,
// which npm, pnpm and yarn all set: `pnpm/11.10.0 npm/? node/v24…`), else npm.
'use strict';

const fs = require('fs');
const path = require('path');

/** The managers `create --package-manager` takes, in Astryx's order; the first is the default. */
const PACKAGE_MANAGERS = ['npm', 'pnpm', 'yarn'];
const DEFAULT_PACKAGE_MANAGER = 'npm';

/**
 * Each manager's commands: `install` (the app's dependencies), `frozen` (exactly the lockfile: CI and offline
 * caches), `add` / `addDev` (one package), `exec` (a package's command from node_modules/.bin), `run` (a package.json
 * script), `offline` (from a vendored cache, no network).
 */
const COMMANDS = {
  npm: {name: 'npm', install: 'npm install', frozen: 'npm ci', add: 'npm install', addDev: 'npm install -D', exec: 'npx', run: 'npm run', offline: 'npm ci --offline'},
  pnpm: {name: 'pnpm', install: 'pnpm install', frozen: 'pnpm install --frozen-lockfile', add: 'pnpm add', addDev: 'pnpm add -D', exec: 'pnpm exec', run: 'pnpm run', offline: 'pnpm install --offline'},
  yarn: {name: 'yarn', install: 'yarn install', frozen: 'yarn install --frozen-lockfile', add: 'yarn add', addDev: 'yarn add -D', exec: 'yarn', run: 'yarn', offline: 'yarn install --offline'},
};

/** Files whose presence in a folder names its manager, in the order they are checked. */
const MARKERS = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['pnpm-workspace.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['.yarnrc.yml', 'yarn'],
  ['package-lock.json', 'npm'],
  ['npm-shrinkwrap.json', 'npm'],
];

/** `pnpm@11.10.0+sha512…` → `pnpm`; null for anything else. */
function fromPackageManagerField(value) {
  const match = typeof value === 'string' ? /^(npm|pnpm|yarn)@/.exec(value.trim()) : null;
  return match ? match[1] : null;
}

/** `pnpm/11.10.0 npm/? node/v24.20.0 linux x64` → `pnpm`; null for anything else. */
function fromUserAgent(value) {
  const match = typeof value === 'string' ? /^(npm|pnpm|yarn)\//.exec(value.trim()) : null;
  return match ? match[1] : null;
}

/**
 * The app's manager: `{name, source}` — `source` says what decided it (`package.json packageManager`, a marker file's
 * path, `npm_config_user_agent`, or `default`). `dir` is the app folder (null: only the environment decides).
 */
function detectPackageManager(dir, {env = process.env} = {}) {
  for (let current = dir ? path.resolve(dir) : null; current; ) {
    try {
      const field = fromPackageManagerField(JSON.parse(fs.readFileSync(path.join(current, 'package.json'), 'utf8')).packageManager);
      if (field) return {name: field, source: `${path.join(current, 'package.json')} packageManager`};
    } catch {
      // no package.json here, or unreadable: the markers still count
    }
    for (const [file, name] of MARKERS) {
      if (fs.existsSync(path.join(current, file))) return {name, source: path.join(current, file)};
    }
    const parent = path.dirname(current);
    current = parent === current ? null : parent;
  }
  const agent = fromUserAgent(env?.npm_config_user_agent);
  if (agent) return {name: agent, source: 'npm_config_user_agent'};
  return {name: DEFAULT_PACKAGE_MANAGER, source: 'default'};
}

/** The commands for a manager name (`npm`, `pnpm`, `yarn`); npm's for anything else. */
function commandsFor(name) {
  return COMMANDS[name] ?? COMMANDS[DEFAULT_PACKAGE_MANAGER];
}

/** The commands of the manager the app at `dir` uses (detectPackageManager + commandsFor). */
function appCommands(dir, options) {
  return commandsFor(detectPackageManager(dir, options).name);
}

module.exports = {PACKAGE_MANAGERS, DEFAULT_PACKAGE_MANAGER, COMMANDS, MARKERS, detectPackageManager, commandsFor, appCommands, fromPackageManagerField, fromUserAgent};
