#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Core or opt-in (platform/README.md, "Core or opt-in: the rule"). Core is linked into every app; a capability is linked
// only where the app lists it. So core holds nothing an app has to ask for on purpose: no usage string, no background
// mode, no runtime permission, no privacy-manifest line, no gated system framework or library, no call into a
// permission-gated API — unless platform/scripts/capability-policy.json names the entry under `core` with its reason.
// Everything else of that kind belongs to a capability (declarations/<capability>.json, its `ios/<capability>/` subspec
// and `android/src/<capability>/` source set). This check holds the rule over every place core can grow:
//
//   O1 the declarations: core.json is the only always-linked declaration; every other declarations/<name>.json is an
//      opt-in capability; the config plugin's capability list is exactly those names (never `core`); the podspec
//      links `Core` by default and makes every other subspec from the declarations;
//   O2 core's host declarations (declarations/core.json): no usage string, background mode or Android feature; Info.plist
//      and manifest entries of no gated key or kind; only listed Android permissions; only listed privacy families
//      (with their reason codes) and listed app-side reason options (`privacy.<option>`);
//   O3 core's privacy manifest (ios/PrivacyInfo.xcprivacy): only listed families and codes, no tracking, no collected
//      data type, no tracking domain;
//   O4 core's native linkage: the podspec's Core frameworks and the declaration's `ios.frameworks` name no gated
//      framework that is not listed; the Gradle module's always-on dependencies and the declaration's `android.libraries`
//      no gated library that is not listed; core's AndroidManifest.xml declares no permission, feature or
//      foreground-service type;
//   O5 core's native sources (ios/ and common/ outside the capability folders and the tests; android/src/main): no call
//      into a gated API outside the listed files, and a listed file names only its listed permissions;
//   O6 the list itself: every `core` entry still matches something (a stale exception fails), and every entry has its
//      one-line reason. Entries with `debt` hold today and are printed as the audit (they move in their own change).
//
// Every finding names the rule. The capabilities come from the declarations folder, so the check holds in every
// flavour, whichever capabilities it carries.
//
// Usage: node platform/scripts/check-capability-policy.mjs [--package <packages/react-native>] [--quiet]
// Exit codes: 0 clean, 1 findings. Self-test: platform/scripts/check-capability-policy.test.mjs (`npm run
// platform:test:plugin`).
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {readPrivacyManifest} from './check-privacy-manifest.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** The package folder (packages/react-native) of this checkout. */
export const PACKAGE = path.resolve(HERE, '..', '..');
/** Where every finding points. */
export const RULE = 'platform/README.md § Core or opt-in: the rule';
const POLICY_FILE = 'platform/scripts/capability-policy.json';
const NOT_CAPABILITIES = ['schema.json', 'index.json', 'core.json'];
const SKIP_IOS_DIRS = new Set(['Tests', 'HostedTests', 'tests']);
const IOS_SOURCE = /\.(?:h|m|mm|swift|c|cc|cpp|hpp)$/;
const ANDROID_SOURCE = /\.(?:kt|java)$/;

/** The policy (platform/scripts/capability-policy.json) of the package at `packageDir`. */
export function readPolicy(packageDir = PACKAGE) {
  return JSON.parse(fs.readFileSync(path.join(packageDir, POLICY_FILE), 'utf8'));
}

/**
 * Core's declaration and the opt-in capabilities' names, from the declarations folder (one source, as the plugin reads
 * it). A declaration with `status: "core"` (the native half of the library's components: `controls`, `navigation`) is
 * core's (`inCore`): its sources are core's sources, held to the rule like the rest of core.
 */
export function readDeclarations(platform) {
  const dir = path.join(platform, 'declarations');
  const read = name => JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8'));
  const declared = fs.readdirSync(dir).filter(name => name.endsWith('.json') && !NOT_CAPABILITIES.includes(name)).map(name => name.slice(0, -5)).sort();
  const inCore = declared.filter(name => read(name).status === 'core');
  const optIn = declared.filter(name => !inCore.includes(name));
  return {core: read('core'), optIn, inCore, read};
}

/**
 * Source text with its comments blanked (newlines kept, so line numbers hold), read in one pass so a `/*` inside a line
 * comment or a string (`image/*`) opens nothing. `strings: 'blank'` empties string literals too (an API name in a message
 * is not a call); `strings: 'keep'` leaves them (a permission name in a string is a reference). Handles `//`, `/* … *\/`,
 * `"…"` with escapes, Objective-C `@"…"` and Swift/Kotlin `"""…"""`.
 */
export function stripSource(text, {strings = 'blank'} = {}) {
  let out = '';
  let i = 0;
  const blank = chunk => chunk.replace(/[^\n]/g, ' ');
  while (i < text.length) {
    const two = text.slice(i, i + 2);
    if (two === '//') {
      const end = text.indexOf('\n', i);
      const stop = end < 0 ? text.length : end;
      out += blank(text.slice(i, stop));
      i = stop;
    } else if (two === '/*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end < 0 ? text.length : end + 2;
      out += blank(text.slice(i, stop));
      i = stop;
    } else if (text[i] === "'" && /^'(?:\\.|[^\\'\n])'/.test(text.slice(i, i + 4))) {
      // A character literal ('"', '\''): copied as it is, so its quote opens no string.
      const length = text[i + 1] === '\\' ? 4 : 3;
      out += text.slice(i, i + length);
      i += length;
    } else if (text[i] === '"') {
      let stop;
      if (text.slice(i, i + 3) === '"""') {
        const end = text.indexOf('"""', i + 3);
        stop = end < 0 ? text.length : end + 3;
      } else {
        stop = i + 1;
        while (stop < text.length && text[stop] !== '"' && text[stop] !== '\n') stop += text[stop] === '\\' ? 2 : 1;
        stop = Math.min(stop + 1, text.length);
      }
      const literal = text.slice(i, stop);
      out += strings === 'keep' ? literal : `"${blank(literal.slice(1, -1))}"`;
      i = stop;
    } else {
      out += text[i];
      i += 1;
    }
  }
  return out;
}

function walk(dir, keep, skipDir = () => false, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skipDir(entry.name, full)) walk(full, keep, skipDir, out);
    } else if (keep(entry.name)) out.push(full);
  }
  return out.sort();
}

/**
 * Core's native source files, relative to `platform`: ios/ and common/ outside the opt-in capability folders and tests;
 * android/src/main and the core-linked capabilities' android/src/<capability>/java (`inCore`).
 */
export function coreSources(platform, optIn, inCore = []) {
  const ios = path.join(platform, 'ios');
  const skipIos = (name, full) => SKIP_IOS_DIRS.has(name) || (path.dirname(full) === ios && optIn.includes(name));
  const files = [
    ...walk(ios, name => IOS_SOURCE.test(name), skipIos).map(file => ({file, kind: 'ios'})),
    ...walk(path.join(platform, 'common'), name => IOS_SOURCE.test(name), name => name === 'tests').map(file => ({file, kind: 'ios'})),
    ...walk(path.join(platform, 'android', 'src', 'main'), name => ANDROID_SOURCE.test(name)).map(file => ({file, kind: 'android'})),
    ...inCore.flatMap(cap => walk(path.join(platform, 'android', 'src', cap, 'java'), name => ANDROID_SOURCE.test(name)).map(file => ({file, kind: 'android'}))),
  ];
  return files.map(({file, kind}) => ({rel: path.relative(platform, file).split(path.sep).join('/'), file, kind}));
}

/** The podspec's Core frameworks and default subspec, and the literal subspec names besides `Core`. */
export function readPodspec(text) {
  const core = /s\.subspec\s+'Core'\s+do\s*\|(\w+)\|([\s\S]*?)\n {2}end\b/.exec(text);
  const frameworksLine = core ? new RegExp(`${core[1]}\\.frameworks\\s*=\\s*([^\\n]+)`).exec(core[2]) : null;
  const frameworks = frameworksLine ? [...frameworksLine[1].matchAll(/'([^']+)'/g)].map(match => match[1]) : null;
  const defaults = /s\.default_subspecs\s*=\s*([^\n]+)/.exec(text);
  const literalSubspecs = [...text.matchAll(/\bs\.subspec\s+['"]([^'"]+)['"]/g)].map(match => match[1]).filter(name => name !== 'Core');
  return {frameworks, defaultSubspecs: defaults ? [...defaults[1].matchAll(/'([^']+)'/g)].map(match => match[1]) : null, literalSubspecs, derivesFromDeclarations: /capability_declarations\.each\b/.test(text) && /s\.subspec\s+dir\.capitalize\b/.test(text)};
}

/** The Gradle module's always-on dependencies: `implementation`/`api` lines directly in the `dependencies` block (outside any `if`). */
export function readGradleCoreDependencies(text) {
  const start = text.search(/^dependencies\s*\{/m);
  if (start < 0) return null;
  const out = [];
  let depth = 0;
  for (const line of text.slice(start).split('\n')) {
    const code = line.replace(/\/\/.*$/, '');
    if (depth === 1) {
      const match = /^\s*(?:implementation|api)\s*\(?\s*['"]([^'"]+)['"]/.exec(code);
      if (match) out.push(match[1]);
    }
    depth += (code.match(/\{/g) ?? []).length - (code.match(/\}/g) ?? []).length;
    if (depth <= 0) break;
  }
  return out;
}

const reasonless = entry => typeof entry?.reason !== 'string' || !entry.reason.trim();

/**
 * Holds the rule over the package at `packageDir`. Returns `{findings, audit, optIn}`: findings fail; `audit` lists the
 * `debt` entries (core holds them today; each moves in its own change). `plugin` also loads the config plugin and
 * compares its capability list (the repository run; a fixture tree has no plugin).
 */
export function checkCapabilityPolicy({packageDir = PACKAGE, policy, plugin = false} = {}) {
  const platform = path.join(packageDir, 'platform');
  policy ??= readPolicy(packageDir);
  const findings = [];
  const fail = (where, message) => findings.push(`${where}: ${message} (${RULE})`);
  const used = new Set();
  const use = (kind, key) => used.add(`${kind}:${key}`);
  const allowed = policy.core;
  const gated = policy.gated;

  // O6 (first half): every exception carries its reason.
  for (const [kind, entries] of Object.entries(allowed)) for (const [key, entry] of Object.entries(entries)) if (reasonless(entry)) fail(POLICY_FILE, `core.${kind}.${key} has no one-line reason`);

  // O1 the declarations, the plugin's list and the podspec's subspecs.
  const {core, optIn, inCore, read} = readDeclarations(platform);
  if (core.capability !== 'core') fail('declarations/core.json', `names capability "${core.capability}"; core's declaration is "core"`);
  for (const name of optIn) {
    const decl = read(name);
    if (decl.schemaVersion === 1 && decl.capability !== name) fail(`declarations/${name}.json`, `names capability "${decl.capability}"; an opt-in capability's declaration is named after it`);
    if (decl.capability === 'core') fail(`declarations/${name}.json`, 'claims to be core: core has one declaration (core.json); any other declaration is an opt-in capability');
  }
  if (plugin) {
    let listed;
    try {
      const loaded = createRequire(import.meta.url)(path.join(platform, 'plugin', 'index.js'));
      // The names the plugin accepts that are part of core link nothing: the opt-in list is the rest.
      listed = loaded.CAPABILITIES.filter(name => !(loaded.CORE_CAPABILITIES ?? []).includes(name));
      if (JSON.stringify([...(loaded.CORE_CAPABILITIES ?? [])].sort()) !== JSON.stringify(inCore)) fail('plugin/index.js', `treats ${(loaded.CORE_CAPABILITIES ?? []).join(', ') || 'none'} as part of core; the declarations name ${inCore.join(', ') || 'none'}`);
    } catch (error) {
      fail('plugin/index.js', `could not be loaded to read its capability list: ${error.message}`);
    }
    if (listed && JSON.stringify([...listed].sort()) !== JSON.stringify(optIn)) fail('plugin/index.js', `lists the capabilities ${listed.join(', ')}; the declarations name ${optIn.join(', ')} (the plugin must offer every opt-in capability, and never core)`);
  }
  const podspecPath = path.join(packageDir, 'AstryxPlatform.podspec');
  const podspec = fs.existsSync(podspecPath) ? readPodspec(fs.readFileSync(podspecPath, 'utf8')) : null;
  if (!podspec) fail('AstryxPlatform.podspec', 'is missing');
  else {
    if (JSON.stringify(podspec.defaultSubspecs) !== JSON.stringify(['Core'])) fail('AstryxPlatform.podspec', `default_subspecs is ${JSON.stringify(podspec.defaultSubspecs)}; only Core is linked by default`);
    if (podspec.literalSubspecs.length) fail('AstryxPlatform.podspec', `names subspecs ${podspec.literalSubspecs.join(', ')} by hand; every subspec besides Core comes from a declaration (an opt-in capability)`);
    if (!podspec.derivesFromDeclarations) fail('AstryxPlatform.podspec', 'does not make its capability subspecs from the declarations (`capability_declarations.each` … `s.subspec dir.capitalize`)');
    if (!podspec.frameworks) fail('AstryxPlatform.podspec', 'has no `frameworks` line in its Core subspec to check');
  }

  // O2 core's host declarations.
  const usagePattern = new RegExp(gated.usageStringPattern);
  const listed = (kind, key) => Object.hasOwn(allowed[kind] ?? {}, key);
  for (const entry of core.ios?.usageStrings ?? []) if (!listed('usageStrings', entry.key)) fail('declarations/core.json', `ios.usageStrings has ${entry.key}: a usage string is a prompt the app asks for on purpose, so it belongs to an opt-in capability`);
  else use('usageStrings', entry.key);
  for (const mode of core.ios?.backgroundModes ?? []) if (!listed('backgroundModes', mode)) fail('declarations/core.json', `ios.backgroundModes has ${mode}: a background mode belongs to an opt-in capability`);
  else use('backgroundModes', mode);
  for (const entry of core.ios?.infoPlist ?? []) {
    if (usagePattern.test(entry.key) || gated.infoPlistKeys.includes(entry.key)) fail('declarations/core.json', `ios.infoPlist has ${entry.key}: a usage string, background mode or service list belongs to an opt-in capability`);
  }
  for (const feature of core.android?.features ?? []) if (!listed('androidFeatures', feature)) fail('declarations/core.json', `android.features has ${feature}: a hardware feature belongs to an opt-in capability`);
  else use('androidFeatures', feature);
  const allowedPermissions = new Set(Object.keys(allowed.androidPermissions ?? {}));
  for (const permission of core.android?.permissions ?? []) {
    if (!allowedPermissions.has(permission.name)) fail('declarations/core.json', `android.permissions has ${permission.name}: a permission belongs to an opt-in capability unless the policy lists it for core with its reason`);
    else use('androidPermissions', permission.name);
  }
  for (const entry of core.android?.manifestEntries ?? []) if (gated.manifestKinds.includes(entry.kind)) fail('declarations/core.json', `android.manifestEntries has a ${entry.kind} entry (${entry.name}): it belongs to an opt-in capability`);
  const allowedFamily = new Map(Object.entries(allowed.privacyApis ?? {}));
  for (const entry of core.ios?.privacy?.accessedApiTypes ?? []) {
    const listedFamily = allowedFamily.get(entry.category);
    if (!listedFamily) fail('declarations/core.json', `ios.privacy names ${entry.category}: a required-reason API family belongs to an opt-in capability unless the policy lists it for core`);
    else {
      use('privacyApis', entry.category);
      const extra = (entry.reasons ?? []).filter(reason => !listedFamily.reasons.includes(reason));
      if (extra.length) fail('declarations/core.json', `ios.privacy gives ${entry.category} the reason codes ${extra.join(', ')} the policy does not list for core`);
    }
    for (const appReason of entry.appReasons ?? []) {
      if (allowed.privacyAppReasons?.[appReason.option]?.code !== appReason.reason) fail('declarations/core.json', `ios.privacy app reason ${appReason.reason} (privacy.${appReason.option}) is a plugin key core does not list: it belongs to an opt-in capability`);
      else use('privacyAppReasons', appReason.option);
    }
  }

  // O3 core's privacy manifest.
  const manifestPath = path.join(platform, 'ios', 'PrivacyInfo.xcprivacy');
  if (fs.existsSync(manifestPath)) {
    const manifest = readPrivacyManifest(fs.readFileSync(manifestPath, 'utf8'), 'ios/PrivacyInfo.xcprivacy');
    for (const problem of manifest.problems) fail('ios/PrivacyInfo.xcprivacy', problem);
    for (const [category, reasons] of Object.entries(manifest.types)) {
      const listedFamily = allowedFamily.get(category);
      if (!listedFamily) fail('ios/PrivacyInfo.xcprivacy', `declares ${category}: core's manifest holds only the families the policy lists for core`);
      else {
        use('privacyApis', category);
        const extra = reasons.filter(reason => !listedFamily.reasons.includes(reason));
        if (extra.length) fail('ios/PrivacyInfo.xcprivacy', `gives ${category} the reason codes ${extra.join(', ')} the policy does not list for core`);
      }
    }
    if (manifest.tracking !== false) fail('ios/PrivacyInfo.xcprivacy', 'NSPrivacyTracking is not false: tracking is never core');
    if (manifest.collectedDataTypes?.length) fail('ios/PrivacyInfo.xcprivacy', 'NSPrivacyCollectedDataTypes is not empty: a collected data type is never core');
    if (manifest.trackingDomains?.length) fail('ios/PrivacyInfo.xcprivacy', 'NSPrivacyTrackingDomains is not empty: a tracking domain is never core');
  }

  // O4 core's native linkage.
  const gatedFramework = new Map(gated.iosFrameworks.map(entry => [entry.name, entry.needs]));
  const frameworks = new Map();
  for (const name of core.ios?.frameworks ?? []) frameworks.set(name, 'declarations/core.json ios.frameworks');
  for (const name of podspec?.frameworks ?? []) if (!frameworks.has(name)) frameworks.set(name, 'AstryxPlatform.podspec Core frameworks');
  for (const [name, where] of frameworks) {
    if (!gatedFramework.has(name)) continue;
    if (!listed('frameworks', name)) fail(where, `links ${name} in core, which an app reaches only by asking (${gatedFramework.get(name)}): link it from an opt-in capability's subspec`);
    else use('frameworks', name);
  }
  const gradlePath = path.join(platform, 'android', 'build.gradle');
  const gradleCore = fs.existsSync(gradlePath) ? readGradleCoreDependencies(fs.readFileSync(gradlePath, 'utf8')) : [];
  if (gradleCore === null) fail('android/build.gradle', 'has no dependencies block to check');
  for (const [library, where] of [...(core.android?.libraries ?? []).map(lib => [lib, 'declarations/core.json android.libraries']), ...(gradleCore ?? []).map(lib => [lib, 'android/build.gradle (always-on dependencies)'])]) {
    const hit = gated.androidLibraries.find(entry => library.startsWith(entry.prefix));
    if (!hit) continue;
    const name = library.split(':').slice(0, 2).join(':');
    if (!listed('androidLibraries', name)) fail(where, `links ${library} in core, which an app reaches only with ${hit.needs}: add it under the capability's \`if (astryxCapabilities.contains(…))\` block`);
    else use('androidLibraries', name);
  }
  const manifestXml = path.join(platform, 'android', 'src', 'main', 'AndroidManifest.xml');
  if (fs.existsSync(manifestXml)) {
    const xml = fs.readFileSync(manifestXml, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    for (const [pattern, what] of [[/<uses-permission(?:-sdk-23)?\b/, 'a permission'], [/<uses-feature\b/, 'a hardware feature'], [/\bforegroundServiceType\s*=/, 'a foreground-service type']]) {
      if (pattern.test(xml)) fail('android/src/main/AndroidManifest.xml', `declares ${what}: core's manifest declares none; the opt-in capability's declaration lists it and the plugin writes it into the app`);
    }
  }

  // O5 core's native sources.
  const exceptions = Object.values(allowed.gatedApis ?? {});
  for (const {rel, file, kind} of coreSources(platform, optIn, inCore)) {
    const raw = fs.readFileSync(file, 'utf8');
    const code = stripSource(raw);
    const withStrings = kind === 'android' ? stripSource(raw, {strings: 'keep'}) : code;
    for (const api of kind === 'ios' ? gated.iosApis : gated.androidApis) {
      const pattern = new RegExp(api.pattern, 'g');
      const text = api.id === 'permission-name' ? withStrings : code;
      for (const match of text.matchAll(pattern)) {
        const exception = exceptions.find(entry => entry.file === rel && entry.api === api.id);
        if (api.id === 'permission-name') {
          const name = match[1] ?? match[2];
          if (allowedPermissions.has(`android.permission.${name}`)) continue;
          if (exception && (exception.names ?? []).includes(name)) {
            use('gatedApis', `${rel}#${api.id}#${name}`);
            continue;
          }
          fail(rel, `names android.permission.${name} in core (${api.needs}): the code that needs it belongs to the opt-in capability that declares it`);
          continue;
        }
        if (exception) {
          use('gatedApis', `${rel}#${api.id}`);
          continue;
        }
        const line = text.slice(0, match.index).split('\n').length;
        fail(`${rel}:${line}`, `calls ${match[0].trim()} in core (${api.needs}): move the call into the opt-in capability that declares it`);
      }
    }
  }

  // O6 (second half): no stale exception.
  for (const [kind, entries] of Object.entries(allowed)) {
    if (kind === 'gatedApis') continue;
    for (const key of Object.keys(entries)) if (!used.has(`${kind}:${key}`)) fail(POLICY_FILE, `core.${kind} lists ${key}, which core no longer holds: remove the exception`);
  }
  for (const [id, entry] of Object.entries(allowed.gatedApis ?? {})) {
    const keys = entry.api === 'permission-name' ? (entry.names ?? []).map(name => `${entry.file}#${entry.api}#${name}`) : [`${entry.file}#${entry.api}`];
    for (const key of keys) if (!used.has(`gatedApis:${key}`)) fail(POLICY_FILE, `core.gatedApis.${id} lists ${key.replace(/#/g, ' ')}, which core no longer calls: remove the exception`);
  }

  const audit = Object.entries(allowed).flatMap(([kind, entries]) => Object.entries(entries).filter(([, entry]) => entry.debt).map(([key, entry]) => `core.${kind}.${key}: ${entry.debt}`));
  return {findings, audit, optIn};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--package');
  const packageDir = at >= 0 ? path.resolve(args[at + 1]) : PACKAGE;
  const quiet = args.includes('--quiet');
  const {findings, audit, optIn} = checkCapabilityPolicy({packageDir, plugin: true});
  if (findings.length) {
    console.error(`Core or opt-in: ${findings.length} finding(s)\n${findings.map(finding => `  - ${finding}`).join('\n')}`);
    process.exit(1);
  }
  if (!quiet) {
    console.log(`Core or opt-in: OK (core + ${optIn.length} opt-in capabilities: ${optIn.join(', ')})`);
    if (audit.length) console.log(`Held in core, due to move (${audit.length}):\n${audit.map(line => `  - ${line}`).join('\n')}`);
  }
}
