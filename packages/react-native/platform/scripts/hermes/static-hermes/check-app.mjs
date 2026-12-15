#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Static Hermes: checks that a built or repackaged iOS app carries everything its split Release bundle needs (platform
// README, "Static Hermes"). An app whose main.jsbundle is a split app part (its first statement checks the framework
// part's marker) only starts when AstryxStaticHermes.json and the framework part's bytecode sit beside it and the record
// names this main.jsbundle; a repackaging step that copies main.jsbundle alone (an export, a re-signed bundle) produces
// an app that stops at launch. Run it on every repackaged .app before it ships:
//
//   check-app.mjs <App.app> [--binary <executable>]
//
// --binary also checks that the executable links the unit for the record's key (the registration object's key string);
// without it the framework part would run as bytecode, a slower app rather than a broken one. A whole bundle with no
// record (Debug, an opted-out Release build) passes. Exit 1 on any problem, each named on stderr.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {MARKER} from './split.mjs';
import {FRAMEWORK_BUNDLE, RECORD, bytecodeSourceHash} from './unit.mjs';

const APP_BUNDLE = 'main.jsbundle';
const HEX64 = /^[0-9a-f]{64}$/;

const contains = (buffer, text) => buffer.indexOf(Buffer.from(text, 'latin1')) !== -1;

/**
 * Checks the app folder `app`. Returns `{kind, problems, facts}`: kind `whole` (main.jsbundle is a whole bundle) or
 * `split` (an app part); problems and facts are sentences. `binary`: the executable to check for the unit.
 */
export function checkApp(app, {binary} = {}) {
  const problems = [];
  const facts = [];
  const mainPath = path.join(app, APP_BUNDLE);
  if (!fs.existsSync(mainPath)) return {kind: 'missing', problems: [`${APP_BUNDLE} is missing from ${app}`], facts};
  const main = fs.readFileSync(mainPath);
  const kind = contains(main, MARKER) ? 'split' : 'whole';
  const recordPath = path.join(app, RECORD);
  const hasRecord = fs.existsSync(recordPath);
  if (kind === 'whole') {
    if (hasRecord) problems.push(`${RECORD} is present but ${APP_BUNDLE} is a whole bundle, not the app part it records`);
    else facts.push(`${APP_BUNDLE} is a whole bundle (no Static Hermes split)`);
    return {kind, problems, facts};
  }

  facts.push(`${APP_BUNDLE} is a Static Hermes app part`);
  if (!hasRecord) {
    problems.push(`${RECORD} is missing: ${APP_BUNDLE} is a split app part, so the app would stop at launch (copy ${RECORD} and ${FRAMEWORK_BUNDLE} beside ${APP_BUNDLE})`);
    if (!fs.existsSync(path.join(app, FRAMEWORK_BUNDLE))) problems.push(`${FRAMEWORK_BUNDLE} is missing too`);
    return {kind, problems, facts};
  }
  let record;
  try {
    record = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
  } catch (error) {
    problems.push(`${RECORD} is not JSON: ${error.message}`);
    return {kind, problems, facts};
  }
  const {key, appSourceHash, framework} = record || {};
  if (typeof key !== 'string' || !HEX64.test(key)) problems.push(`${RECORD} has no framework key`);
  if (typeof appSourceHash !== 'string' || appSourceHash === '') problems.push(`${RECORD} has no appSourceHash`);
  if (typeof framework !== 'string' || framework === '' || framework.includes('/') || framework.startsWith('.')) {
    problems.push(`${RECORD} names no framework part file`);
  }
  if (problems.length > 0) return {kind, problems, facts};

  let actual = null;
  try {
    actual = bytecodeSourceHash(main);
  } catch {
    problems.push(`${APP_BUNDLE} is not Hermes bytecode`);
  }
  if (actual !== null && actual !== appSourceHash) {
    problems.push(`${APP_BUNDLE} (source hash ${actual}) is not the app part ${RECORD} records (${appSourceHash})`);
  }
  if (!contains(main, key)) problems.push(`${APP_BUNDLE} does not check for framework key ${key.slice(0, 12)}…`);
  const frameworkPath = path.join(app, framework);
  if (!fs.existsSync(frameworkPath)) {
    problems.push(`${framework} (the framework part, ${RECORD}) is missing: the app would stop at launch whenever the unit cannot run`);
  } else {
    const bytes = fs.readFileSync(frameworkPath);
    try {
      bytecodeSourceHash(bytes);
    } catch {
      problems.push(`${framework} is not Hermes bytecode`);
    }
    if (!contains(bytes, key)) problems.push(`${framework} does not set framework key ${key.slice(0, 12)}…`);
    else facts.push(`${framework} present (${bytes.length} bytes), sets key ${key.slice(0, 12)}…`);
  }
  if (problems.length === 0) facts.push(`${RECORD} matches ${APP_BUNDLE} (source hash ${appSourceHash})`);
  if (binary) {
    if (!fs.existsSync(binary)) problems.push(`executable ${binary} is missing`);
    else if (!contains(fs.readFileSync(binary), key)) problems.push(`${path.basename(binary)} does not link the unit for key ${key.slice(0, 12)}… (the framework part would run as bytecode)`);
    else facts.push(`${path.basename(binary)} links the unit for key ${key.slice(0, 12)}…`);
  }
  return {kind, problems, facts};
}

export function main(argv) {
  const args = [...argv];
  let binary;
  const at = args.indexOf('--binary');
  if (at !== -1) {
    binary = args[at + 1];
    args.splice(at, 2);
  }
  if (args.length !== 1 || (at !== -1 && !binary)) {
    console.error('usage: check-app.mjs <App.app> [--binary <executable>]');
    return 2;
  }
  const {problems, facts} = checkApp(args[0], {binary});
  for (const fact of facts) console.log(`static-hermes: ${fact}`);
  for (const problem of problems) console.error(`static-hermes: ${problem}`);
  return problems.length === 0 ? 0 : 1;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
