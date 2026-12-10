// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The consumer's Babel line for the import rewrite (`./index.js`), as text: what `create` writes into a new app's
 * `babel.config.js`, what `apply` adds to an existing one, and what `doctor` checks for. Pure string functions over the
 * file's source, so a project's own formatting survives; `null` means the file is not one these edits understand (the
 * caller prints the line for the person to add).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const IMPORT_REWRITE_PLUGIN = '@astryxdesign/react-native/babel';
const PLUGIN_LINE = `plugins: ['${IMPORT_REWRITE_PLUGIN}'],`;

/** Whether a babel config's source loads the import rewrite (as a string, or through `require.resolve`). */
function hasImportRewrite(source) {
  return typeof source === 'string' && source.includes(IMPORT_REWRITE_PLUGIN);
}

/**
 * The source with the plugin added: first in an existing `plugins: [` list, else a `plugins` entry after the
 * `module.exports = {` (or `export default {`) opening brace. Unchanged when it is already there; null when the file has
 * neither shape.
 */
function withImportRewrite(source) {
  if (hasImportRewrite(source)) return source;
  const plugins = /plugins\s*:\s*\[/.exec(source);
  if (plugins) {
    const at = plugins.index + plugins[0].length;
    const rest = source.slice(at);
    const empty = /^\s*\]/.test(rest);
    return `${source.slice(0, at)}'${IMPORT_REWRITE_PLUGIN}'${empty ? '' : ', '}${rest}`;
  }
  const opening = /(module\.exports\s*=\s*\{|export\s+default\s+\{)/.exec(source);
  if (opening) {
    const at = opening.index + opening[0].length;
    const rest = source.slice(at);
    const indent = /^\n([ \t]+)/.exec(rest)?.[1] ?? '  ';
    return `${source.slice(0, at)}\n${indent}${PLUGIN_LINE}${rest}`;
  }
  return null;
}

/**
 * The measured cost of leaving the line out: the one-button bundle with and without the rewrite, as the shipped import
 * map carries it (`measured.oneButton`, written by `npm run generate` from bundle-budgets.json); in the repository the
 * budgets file itself is the fallback. Null when neither has the numbers.
 */
function importRewriteCost(mapFile = path.join(__dirname, 'import-map.json'), budgetsFile = path.join(__dirname, '..', 'bundle-budgets.json')) {
  try {
    const measured = JSON.parse(fs.readFileSync(mapFile, 'utf8')).measured?.oneButton;
    if (typeof measured?.rootBytes === 'number' && typeof measured?.rewrittenBytes === 'number') return {withoutBytes: measured.rootBytes, withBytes: measured.rewrittenBytes};
  } catch {
    // no map, or an older one without the numbers: the budgets file below
  }
  try {
    const budgets = JSON.parse(fs.readFileSync(budgetsFile, 'utf8'));
    const without = budgets.fixtures['one-button']?.measured?.bytes;
    const withPlugin = budgets.fixtures['one-button-babel']?.measured?.bytes;
    return typeof without === 'number' && typeof withPlugin === 'number' ? {withoutBytes: without, withBytes: withPlugin} : null;
  } catch {
    return null;
  }
}

/** The doctor's line for a project whose babel config lacks the plugin. */
function importRewriteNotice(cost = importRewriteCost()) {
  const mb = bytes => `${(bytes / 1048576).toFixed(1)} MB`;
  const numbers = cost ? ` (a one-button app bundles ${mb(cost.withoutBytes)} of JavaScript instead of ${mb(cost.withBytes)})` : '';
  return `babel.config.js does not load ${IMPORT_REWRITE_PLUGIN}: every import from the package root bundles the whole catalog${numbers}. Add ${PLUGIN_LINE.replace(/,$/, '')} to it.`;
}

module.exports = {IMPORT_REWRITE_PLUGIN, PLUGIN_LINE, hasImportRewrite, withImportRewrite, importRewriteCost, importRewriteNotice};
