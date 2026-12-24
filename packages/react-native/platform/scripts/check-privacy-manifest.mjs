#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Rule P8 — the platform's required-reason API use is declared, once, in every place that ships it. Apple rejects an
// upload (ITMS-91053) when an app's binary calls one of the required-reason API families — file timestamps, system boot
// time, disk space, active keyboards, user defaults — without a PrivacyInfo.xcprivacy naming the family and an approved
// reason code; App Store tooling does not read every manifest inside a static pod, so an app's own manifest must carry
// the platform's lines as well. This check holds four things to each other, both ways, per subspec (core: `ios/`
// outside the capability folders plus `common/`; a capability: `ios/<capability>/`; test folders excluded):
//
//   sources      every family a subspec's Objective-C, Swift and C++ sources call (REQUIRED_REASON_APIS below, string
//                literals and comments stripped) — the only input that is not a declaration;
//   manifest     the subspec's PrivacyInfo.xcprivacy (core's `ios/PrivacyInfo.xcprivacy`, a capability's
//                `ios/<capability>/PrivacyInfo.xcprivacy`): it exists exactly when the sources call a family, declares
//                exactly the families they call, each with reason codes Apple lists for that family, and states
//                NSPrivacyTracking false with NSPrivacyCollectedDataTypes empty (and no tracking domain);
//   declaration  `ios.privacy.accessedApiTypes` of declarations/<capability>.json (present on every declaration, `[]`
//                for none): the same families and reason codes as the manifest — the shell generator merges this block
//                into a generated app's own manifest (plugin `applyPrivacyManifest`); an entry's `appReasons` (a code
//                the app needs for what it does with a value the capability hands it, under a `privacy.<option>`) are
//                codes Apple lists for the family that are not the platform's own and never in the subspec's manifest;
//   shipping     the podspec's resource bundle for each manifest (`AstryxPlatform_privacy`, `AstryxPlatform_<cap>_privacy`)
//                and the generated Package.swift data block (`capabilityPrivacyManifests`, core's resource), so SwiftPM
//                consumers get the same files.
//
// Any mismatch fails: a family used and not declared, a family declared and not used, a reason code Apple does not list
// for the family, a declaration disagreeing with the manifest, a manifest the package would not ship. Nothing is skipped
// silently: a subspec with no source files, a declaration without the block, or an unparsable manifest is a failure.
// The shell template's PrivacyInfo.xcprivacy (React Native's own lines, the base of a generated app's) is held to the
// reason-code table too. `--list` prints every call site. Run by `npm run platform:check:privacy` (platform:verify);
// the platform capability check reuses the scanner for its footprint table. Self-test:
// scripts/check-privacy-manifest.test.mjs (`npm run platform:test:scripts`).
//
// What is not covered (by construction): the scanner reads the platform's own sources, not React Native's or a
// capability's system frameworks (their manifests are theirs); it matches the API names, so a call reached through a
// selector string or key-value coding is not seen (none exists today); and whether a reason code's conditions hold for a
// call site is the reviewer's judgement — the `note` beside each declaration entry says why.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {parsePlist} = require('../shell/format.js');

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** The platform folder (packages/react-native/platform). */
export const PLATFORM = path.resolve(HERE, '..');
/** The package folder (packages/react-native): the podspec and Package.swift. */
export const PACKAGE = path.resolve(PLATFORM, '..');

/** Apple's required-reason API families, as their calls appear in Objective-C, Swift and C/C++ sources. */
export const REQUIRED_REASON_APIS = {
  NSPrivacyAccessedAPICategoryFileTimestamp: /NSFileCreationDate|NSFileModificationDate|NSURLContentModificationDateKey|NSURLCreationDateKey|\.creationDate\b|\.modificationDate\b|fileModificationDate|contentModificationDateKey|creationDateKey|\bf?getattrlist(?:bulk|at)?\s*\(|\b[fl]?stat(?:at)?\s*\(|attributesOfItem/,
  NSPrivacyAccessedAPICategorySystemBootTime: /\bsystemUptime\b|\bmach_absolute_time\s*\(|\bmach_continuous_time\s*\(|\bclock_gettime\s*\(|\bKERN_BOOTTIME\b/,
  NSPrivacyAccessedAPICategoryDiskSpace: /NSFileSystemFreeSize|NSFileSystemSize|\.systemFreeSize\b|\.systemSize\b|volumeAvailableCapacity|volumeTotalCapacity|NSURLVolumeAvailableCapacity|NSURLVolumeTotalCapacity|\bf?statv?fs\s*\(/,
  NSPrivacyAccessedAPICategoryActiveKeyboards: /\bactiveInputModes\b/,
  NSPrivacyAccessedAPICategoryUserDefaults: /\bNSUserDefaults\b|\bUserDefaults\b/,
};

/**
 * The reason codes Apple lists per family (the NSPrivacyAccessedAPITypeReasons values a manifest may carry), from
 * Apple's "Describing use of required reason API" page as read on 2026-11-10. A code Apple adds later is added here (the
 * one table; the declarations schema's pattern only shapes the string).
 */
export const REASON_CODES = {
  NSPrivacyAccessedAPICategoryFileTimestamp: ['DDA9.1', 'C617.1', '3B52.1', '0A2A.1'],
  NSPrivacyAccessedAPICategorySystemBootTime: ['35F9.1', '8FFB.1', '3D61.1'],
  NSPrivacyAccessedAPICategoryDiskSpace: ['85F4.1', 'E174.1', '7D9E.1', 'B728.1'],
  NSPrivacyAccessedAPICategoryActiveKeyboards: ['3EC4.1', '54BD.1'],
  NSPrivacyAccessedAPICategoryUserDefaults: ['CA92.1', '1C8F.1', 'C56D.1', 'AC6B.1'],
};

/**
 * The Package.swift lines the check asserts: the generated block's list of capabilities with a manifest (written by
 * the platform capability check's --write from this prefix, so the two cannot drift apart) and the two static
 * resource lines of the hand-written part.
 */
export const SWIFT_PRIVACY_LIST = 'let capabilityPrivacyManifests: [String] = ';
export const SWIFT_CORE_RESOURCE = ['let corePrivacyManifest = "ios/PrivacyInfo.xcprivacy"', 'resources: [.copy(corePrivacyManifest)'];
export const SWIFT_CAPABILITY_RESOURCE = 'resources: privacyManifest.map { .copy($0) }';

/** The source files the scanner reads (iOS natives and the shared C++). */
export const SOURCE_FILE = /\.(m|mm|swift|h|hpp|c|cc|cpp)$/;

/**
 * Source without string literals and comments (literals first, so a `//` inside a string is not a comment); a block
 * comment leaves its newlines behind, so line numbers in the report are the file's.
 */
export const stripComments = text => text.replace(/@?"(?:[^"\\\n]|\\.)*"/g, '""').replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, '')).replace(/\/\/.*$/gm, '');

function walk(dir, filter, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, filter, out);
    else if (filter(entry.name)) out.push(full);
  }
  return out;
}

const isTestFolder = part => /^tests?$/i.test(part);

/**
 * The required-reason API families `files` call: `{category: ['<relative file>:<line>', …]}` for the families found
 * (a family no file calls has no key). `relativeTo` is the folder the call sites are reported against.
 */
export function scanRequiredReasonApis(files, relativeTo) {
  const use = {};
  for (const file of files) {
    stripComments(fs.readFileSync(file, 'utf8')).split('\n').forEach((line, index) => {
      for (const [category, pattern] of Object.entries(REQUIRED_REASON_APIS)) if (pattern.test(line)) (use[category] ??= []).push(`${path.relative(relativeTo, file).split(path.sep).join('/')}:${index + 1}`);
    });
  }
  return use;
}

/**
 * The subspecs of the package under `platform`: `core` and each opt-in capability in declarations/ (not index.json or
 * schema.json, nor a `status: "core"` one), with the folders whose sources it compiles. Core takes `ios/` outside the
 * opt-in capability folders and `common/`; a capability takes `ios/<capability>/`. Test folders are excluded everywhere.
 */
export function subspecs(platform = PLATFORM) {
  const declarations = path.join(platform, 'declarations');
  // A declaration with `status: "core"` (controls, navigation) has no subspec: its folder is core's, under core's manifest.
  const capabilities = fs.readdirSync(declarations).filter(name => name.endsWith('.json') && !['schema.json', 'index.json', 'core.json'].includes(name)).map(name => name.slice(0, -5)).filter(name => JSON.parse(fs.readFileSync(path.join(declarations, `${name}.json`), 'utf8')).status !== 'core').sort();
  const ios = path.join(platform, 'ios');
  const files = cap => {
    const roots = cap === 'core' ? [ios, path.join(platform, 'common')] : [path.join(ios, cap)];
    return roots.flatMap(root => walk(root, name => SOURCE_FILE.test(name))).filter(file => {
      const parts = path.relative(platform, file).split(path.sep);
      if (parts.some(isTestFolder)) return false;
      return cap === 'core' ? !(parts[0] === 'ios' && capabilities.includes(parts[1])) : true;
    });
  };
  return ['core', ...capabilities].map(cap => ({
    name: cap,
    files: files(cap),
    manifest: cap === 'core' ? path.join(ios, 'PrivacyInfo.xcprivacy') : path.join(ios, cap, 'PrivacyInfo.xcprivacy'),
    declaration: path.join(declarations, `${cap}.json`),
    bundle: cap === 'core' ? 'AstryxPlatform_privacy' : `AstryxPlatform_${cap}_privacy`,
  }));
}

/**
 * A privacy manifest's content as `{types: {category: [reason, …]}, tracking, collectedDataTypes, trackingDomains,
 * problems}`: the shape checked (a dict root, the accessed-API entries as Apple's keys), nothing judged yet.
 */
export function readPrivacyManifest(text, where = 'PrivacyInfo.xcprivacy') {
  const result = {types: {}, tracking: undefined, collectedDataTypes: undefined, trackingDomains: undefined, problems: []};
  let data;
  try {
    data = parsePlist(text, where);
  } catch (error) {
    result.problems.push(error.message);
    return result;
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    result.problems.push(`${where}: the root is not a dict`);
    return result;
  }
  const entries = data.NSPrivacyAccessedAPITypes;
  if (entries !== undefined && !Array.isArray(entries)) result.problems.push(`${where}: NSPrivacyAccessedAPITypes is not an array`);
  for (const [index, entry] of (Array.isArray(entries) ? entries : []).entries()) {
    const at = `${where}: NSPrivacyAccessedAPITypes[${index}]`;
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) { result.problems.push(`${at} is not a dict`); continue; }
    const extra = Object.keys(entry).filter(key => !['NSPrivacyAccessedAPIType', 'NSPrivacyAccessedAPITypeReasons'].includes(key));
    if (extra.length) result.problems.push(`${at} has keys Apple does not define: ${extra.join(', ')}`);
    const category = entry.NSPrivacyAccessedAPIType;
    if (typeof category !== 'string') { result.problems.push(`${at} has no NSPrivacyAccessedAPIType string`); continue; }
    if (!Array.isArray(entry.NSPrivacyAccessedAPITypeReasons) || !entry.NSPrivacyAccessedAPITypeReasons.length || !entry.NSPrivacyAccessedAPITypeReasons.every(reason => typeof reason === 'string')) { result.problems.push(`${at} (${category}) has no NSPrivacyAccessedAPITypeReasons string array`); continue; }
    if (result.types[category]) result.problems.push(`${at} repeats ${category} (one entry per family)`);
    result.types[category] = [...new Set([...(result.types[category] ?? []), ...entry.NSPrivacyAccessedAPITypeReasons])].sort();
  }
  result.tracking = data.NSPrivacyTracking;
  result.collectedDataTypes = data.NSPrivacyCollectedDataTypes;
  result.trackingDomains = data.NSPrivacyTrackingDomains;
  return result;
}

/** Problems with the reason codes a manifest or declaration carries: unknown family, or a code Apple does not list for it. */
export function checkReasonCodes(types, where) {
  const problems = [];
  for (const [category, reasons] of Object.entries(types)) {
    if (!REASON_CODES[category]) { problems.push(`${where}: ${category} is not a required-reason API family (${Object.keys(REASON_CODES).join(', ')})`); continue; }
    for (const reason of reasons) if (!REASON_CODES[category].includes(reason)) problems.push(`${where}: ${reason} is not a reason code Apple lists for ${category} (${REASON_CODES[category].join(', ')})`);
  }
  return problems;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sortedTypes = types => Object.fromEntries(Object.keys(types).sort().map(key => [key, [...types[key]].sort()]));

/**
 * The whole check over the package at `platform` (its parent holds the podspec and Package.swift): `{problems, usage}`,
 * `usage` being `{subspec: {category: [call site, …]}}` for the footprint table. Empty `problems` is the pass.
 */
export function checkPrivacyManifests({platform = PLATFORM} = {}) {
  const problems = [];
  const usage = {};
  const pkg = path.resolve(platform, '..');
  const rel = file => path.relative(pkg, file).split(path.sep).join('/');
  const podspecPath = path.join(pkg, 'AstryxPlatform.podspec');
  const packageSwiftPath = path.join(pkg, 'Package.swift');
  const podspec = fs.existsSync(podspecPath) ? fs.readFileSync(podspecPath, 'utf8') : null;
  const packageSwift = fs.existsSync(packageSwiftPath) ? fs.readFileSync(packageSwiftPath, 'utf8') : null;
  if (podspec === null) problems.push(`${rel(podspecPath)} is missing`);
  if (packageSwift === null) problems.push(`${rel(packageSwiftPath)} is missing`);
  const shippedBySwiftPM = [];

  for (const subspec of subspecs(platform)) {
    const {name, files, manifest, declaration, bundle} = subspec;
    if (!files.length) problems.push(`${name}: no source file to scan (${name === 'core' ? 'platform/ios and platform/common' : `platform/ios/${name}`}); a subspec without sources is a layout change this check does not know`);
    const use = scanRequiredReasonApis(files, pkg);
    usage[name] = use;
    const used = Object.keys(use).sort();
    const hasManifest = fs.existsSync(manifest);

    // sources ↔ manifest
    if (used.length && !hasManifest) problems.push(`${rel(manifest)} is missing: ${name} calls ${used.map(category => `${category} (${use[category].join(', ')})`).join('; ')}`);
    if (!used.length && hasManifest) problems.push(`${rel(manifest)} exists but no source of ${name} calls a required-reason API: remove it (a subspec calling none ships no manifest)`);
    let manifestTypes = null;
    if (hasManifest) {
      const read = readPrivacyManifest(fs.readFileSync(manifest, 'utf8'), rel(manifest));
      problems.push(...read.problems);
      if (!read.problems.length) {
        manifestTypes = sortedTypes(read.types);
        for (const category of used) if (!manifestTypes[category]) problems.push(`${rel(manifest)} does not declare ${category}, which ${use[category].join(', ')} call`);
        for (const category of Object.keys(manifestTypes)) if (!used.includes(category)) problems.push(`${rel(manifest)} declares ${category}, which no source of ${name} calls`);
        problems.push(...checkReasonCodes(manifestTypes, rel(manifest)));
        if (read.tracking !== false) problems.push(`${rel(manifest)}: NSPrivacyTracking must be false (the platform tracks nothing); found ${JSON.stringify(read.tracking)}`);
        if (!Array.isArray(read.collectedDataTypes) || read.collectedDataTypes.length) problems.push(`${rel(manifest)}: NSPrivacyCollectedDataTypes must be an empty array (the platform collects no data type); found ${JSON.stringify(read.collectedDataTypes)}`);
        if (read.trackingDomains !== undefined && (!Array.isArray(read.trackingDomains) || read.trackingDomains.length)) problems.push(`${rel(manifest)}: NSPrivacyTrackingDomains must be absent or empty; found ${JSON.stringify(read.trackingDomains)}`);
      }
    }

    // declaration ↔ manifest (and ↔ sources when there is no manifest)
    if (!fs.existsSync(declaration)) { problems.push(`${rel(declaration)} is missing`); continue; }
    let decl;
    try {
      decl = JSON.parse(fs.readFileSync(declaration, 'utf8'));
    } catch (error) {
      problems.push(`${rel(declaration)}: ${error.message}`);
      continue;
    }
    const block = decl?.ios?.privacy;
    if (!block || typeof block !== 'object' || !Array.isArray(block.accessedApiTypes)) { problems.push(`${rel(declaration)}: ios.privacy.accessedApiTypes is missing ([] when ${name} calls no required-reason API)`); continue; }
    const declaredTypes = {};
    const appReasonOptions = new Map();
    block.accessedApiTypes.forEach((entry, index) => {
      const at = `${rel(declaration)}: ios.privacy.accessedApiTypes[${index}]`;
      if (!entry || typeof entry.category !== 'string' || !Array.isArray(entry.reasons) || !entry.reasons.length) { problems.push(`${at} needs a category and a non-empty reasons array`); return; }
      if (declaredTypes[entry.category]) problems.push(`${at} repeats ${entry.category}`);
      declaredTypes[entry.category] = [...new Set([...(declaredTypes[entry.category] ?? []), ...entry.reasons])].sort();
      // An app's reasons (`appReasons`): codes Apple lists for the family, not among the platform's own, each under a
      // distinct `privacy.<option>`; they belong to the app's manifest, never to the subspec's.
      (entry.appReasons ?? []).forEach((appReason, appIndex) => {
        const here = `${at}.appReasons[${appIndex}]`;
        if (!appReason || typeof appReason.reason !== 'string' || typeof appReason.option !== 'string' || typeof appReason.note !== 'string' || !appReason.note.trim()) { problems.push(`${here} needs reason, option and note`); return; }
        problems.push(...checkReasonCodes({[entry.category]: [appReason.reason]}, here));
        if (entry.reasons.includes(appReason.reason)) problems.push(`${here}: ${appReason.reason} is already one of the platform's own reasons for ${entry.category}; an app reason is a code the platform's use does not need`);
        if (!/^[a-z][A-Za-z0-9]*$/.test(appReason.option)) problems.push(`${here}: option ${JSON.stringify(appReason.option)} is not a plugin option name (lowerCamelCase)`);
        const seen = appReasonOptions.get(appReason.option);
        if (seen && seen !== `${entry.category} ${appReason.reason}`) problems.push(`${here}: option ${appReason.option} is also used for ${seen}; one option adds one code`);
        appReasonOptions.set(appReason.option, `${entry.category} ${appReason.reason}`);
        if (manifestTypes !== null && manifestTypes[entry.category]?.includes(appReason.reason)) problems.push(`${rel(manifest)} declares ${appReason.reason} for ${entry.category}, which ${rel(declaration)} lists as an app reason (privacy.${appReason.option}): the subspec's manifest carries the platform's own reasons only`);
      });
    });
    problems.push(...checkReasonCodes(declaredTypes, rel(declaration)));
    const declared = sortedTypes(declaredTypes);
    if (manifestTypes !== null && !same(declared, manifestTypes)) problems.push(`${rel(declaration)}: ios.privacy declares ${JSON.stringify(declared)} but ${rel(manifest)} declares ${JSON.stringify(manifestTypes)}; the two carry the same families and reason codes`);
    if (!hasManifest && Object.keys(declared).length) problems.push(`${rel(declaration)}: ios.privacy declares ${Object.keys(declared).join(', ')} but ${name} has no manifest and calls no required-reason API: the block is []`);

    // shipping
    if (hasManifest && podspec !== null) {
      const file = rel(manifest);
      const shipped = name === 'core'
        ? new RegExp(`resource_bundles\\s*=\\s*\\{[^}]*'${bundle}'\\s*=>\\s*\\[[^\\]]*'${file.replace(/\//g, '\\/')}'`).test(podspec)
        : /cap\.resource_bundles = \{"AstryxPlatform_#\{dir\}_privacy" => \[privacy\]\} if File\.exist\?/.test(podspec) && /privacy = "platform\/ios\/#\{dir\}\/PrivacyInfo\.xcprivacy"/.test(podspec);
      if (!shipped) problems.push(`${rel(podspecPath)} does not ship ${file} as the '${bundle}' resource bundle`);
    }
    if (hasManifest && name !== 'core') shippedBySwiftPM.push(name);
  }

  if (packageSwift !== null) {
    const listLine = packageSwift.split('\n').find(line => line.startsWith(SWIFT_PRIVACY_LIST));
    const listed = listLine ? [...listLine.slice(SWIFT_PRIVACY_LIST.length).matchAll(/"([^"]+)"/g)].map(match => match[1]).sort() : null;
    if (listed === null) problems.push(`${rel(packageSwiftPath)}: the generated block has no \`${SWIFT_PRIVACY_LIST.trim()}\` line (the platform capability check's --write regenerates it)`);
    else if (!same(listed, shippedBySwiftPM)) problems.push(`${rel(packageSwiftPath)}: capabilityPrivacyManifests is [${listed.join(', ')}] but the capabilities with a manifest are [${shippedBySwiftPM.join(', ')}] (the platform capability check's --write regenerates the block)`);
    if (!SWIFT_CORE_RESOURCE.every(literal => packageSwift.includes(literal))) problems.push(`${rel(packageSwiftPath)}: core's target does not ship ios/PrivacyInfo.xcprivacy as a resource (${SWIFT_CORE_RESOURCE.join(' … ')})`);
    if (!packageSwift.includes(SWIFT_CAPABILITY_RESOURCE)) problems.push(`${rel(packageSwiftPath)}: a capability target does not ship its PrivacyInfo.xcprivacy as a resource (${SWIFT_CAPABILITY_RESOURCE})`);
  }

  // The shell template's manifest: the base of every generated app's, held to Apple's codes.
  const template = path.join(platform, 'shell', 'templates', 'ios', 'HelloWorld', 'PrivacyInfo.xcprivacy');
  if (!fs.existsSync(template)) problems.push(`${rel(template)} is missing (the generated app's base manifest)`);
  else {
    const read = readPrivacyManifest(fs.readFileSync(template, 'utf8'), rel(template));
    problems.push(...read.problems, ...checkReasonCodes(read.types, rel(template)));
  }

  return {problems, usage};
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const {problems, usage} = checkPrivacyManifests();
  if (process.argv.includes('--list')) {
    for (const [subspec, use] of Object.entries(usage)) for (const [category, sites] of Object.entries(use)) for (const site of sites) console.log(`${subspec}\t${category.replace('NSPrivacyAccessedAPICategory', '')}\t${site}`);
  }
  if (problems.length > 0) {
    for (const problem of problems) console.error(`P8 ${problem}`);
    console.error(`check-privacy-manifest: ${problems.length} problem(s)`);
    process.exit(1);
  }
  const declaring = Object.entries(usage).filter(([, use]) => Object.keys(use).length);
  if (!process.argv.includes('--quiet')) console.log(`check-privacy-manifest: ${Object.keys(usage).length} subspecs scanned, ${declaring.length} with required-reason API calls (${declaring.map(([name, use]) => `${name}: ${Object.keys(use).map(category => category.replace('NSPrivacyAccessedAPICategory', '')).join(', ')}`).join('; ')}), every one declared in its manifest, its declaration, the podspec and Package.swift`);
}
