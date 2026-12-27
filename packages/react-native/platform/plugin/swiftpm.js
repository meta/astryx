// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Swift Package Manager twin of the Podfile helper (scripts/podfile/astryx_platform.rb): links the capabilities an
// app opts in. React Native's SwiftPM autolinking (`npx react-native spm`, React Native 0.88) links one product per
// library — this package's `AstryxPlatform`, Core — through the package it resolves at
// `<ios>/build/generated/autolinking/libs/AstryxPlatform`. A capability is a product beside it (`AstryxPlatform-Camera`,
// …; Package.swift), which the app's Xcode project links: a package reference to that same path and one product
// dependency per capability on the app target, the shape React Native's own injection writes. The config plugin calls
// `linkCapabilities` at prebuild when the iOS project is SwiftPM-integrated (React Native's `.spm-injected.json` marker
// inside the .xcodeproj folder); a bare app runs this file:
//
//   node node_modules/<the package's installed name>/platform/plugin/swiftpm.js --project ios camera pdf
//
// Idempotent and replacing: the set of this package's capability products on the target becomes exactly the list
// (Core's product is the autolinker's, never touched here). The pbxproj surgery is React Native's own toolkit
// (scripts/spm/spm-pbxproj, the module its `spm add` uses), resolved from the app, so the two write the same file the
// same way; that module is internal to React Native 0.88, the range this package's peer dependency names.
'use strict';

const fs = require('fs');
const path = require('path');

const PACKAGE = require('../src/platform-packages.json').core;
const DECLARATIONS = path.join(__dirname, '..', 'declarations');
const CAPABILITIES = fs.readdirSync(DECLARATIONS).filter(name => name.endsWith('.json') && !['schema.json', 'index.json', 'core.json'].includes(name)).map(name => name.slice(0, -5)).sort();
const RESERVED = CAPABILITIES.filter(name => JSON.parse(fs.readFileSync(path.join(DECLARATIONS, `${name}.json`), 'utf8')).status === 'reserved');
/** `status: "core"` (controls, navigation): built into the core target, so no product of their own; the name is accepted. */
const CORE_CAPABILITIES = CAPABILITIES.filter(name => JSON.parse(fs.readFileSync(path.join(DECLARATIONS, `${name}.json`), 'utf8')).status === 'core');
/** The SwiftPM name React Native links this package by (package.json `swiftpmConfig.name`; C18 holds it to the pod's name). */
const SWIFT_NAME = require('../../package.json').swiftpmConfig.name;
/** Where React Native's autolinker resolves this package's manifest, relative to the Xcode project's folder. */
const PACKAGE_PATH = `build/generated/autolinking/libs/${SWIFT_NAME}`;
/** React Native's marker of a SwiftPM-integrated project (its `spm add` writes it inside the .xcodeproj folder). */
const SPM_MARKER = '.spm-injected.json';
const PRODUCT_PREFIX = `${SWIFT_NAME}-`;

/** A field's value in an object's body, single-line (`{isa = X; key = value;}`) or multi-line (`\n\t\t\tkey = value;`). */
function fieldValue(text, object, key) {
  const body = text.slice(object.bodyOpen, object.bodyClose);
  const match = new RegExp(`(?:^|[\\s{;])${key} = ("(?:[^"\\\\]|\\\\.)*"|[^;]*);`).exec(body);
  return match ? match[1].replace(/^"|"$/g, '') : null;
}

/** The capability's product (and target) in Package.swift: `camera` → `AstryxPlatform-Camera`. */
function productName(capability) {
  return `${PRODUCT_PREFIX}${capability[0].toUpperCase()}${capability.slice(1)}`;
}

/** React Native's pbxproj toolkit, from the app's react-native (0.88: scripts/spm/spm-pbxproj). */
function toolkitFrom(projectRoot) {
  let file;
  try {
    file = require.resolve('react-native/scripts/spm/spm-pbxproj', {paths: [projectRoot, process.cwd()]});
  } catch {
    throw new Error(`${PACKAGE}: react-native/scripts/spm/spm-pbxproj (React Native 0.88's SwiftPM toolkit) is not resolvable from ${projectRoot}; the Swift package needs React Native 0.88`);
  }
  return require(file);
}

/** The linked (shipped, not reserved, not part of core) capabilities of a list, checked like the Podfile helper checks its argument. */
function linkedCapabilities(capabilities) {
  const names = [...new Set(capabilities.map(name => String(name).trim().toLowerCase()).filter(Boolean))];
  const unknown = names.filter(name => !CAPABILITIES.includes(name));
  if (unknown.length) throw new Error(`${PACKAGE}: unknown capabilities ${unknown.join(', ')} (the capabilities are ${CAPABILITIES.join(', ')})`);
  return names.filter(name => !RESERVED.includes(name) && !CORE_CAPABILITIES.includes(name)).sort();
}

/**
 * The pbxproj text with exactly the listed capabilities' products linked on the app target (`targetName` picks one of
 * several application targets). Pure: text in, text out; `toolkit` is React Native's spm-pbxproj module.
 */
function applySwiftPackageProducts(text, capabilities, toolkit, targetName) {
  const wanted = linkedCapabilities(capabilities).map(productName);
  const uuid = (kind, id) => toolkit.generateUUID(`${PACKAGE}:swiftpm:${kind}:${id}`);
  const targets = toolkit.findApplicationTargets(text);
  const target = targetName ? targets.find(t => t.name === targetName) : targets.length === 1 ? targets[0] : null;
  if (!target) throw new Error(`${PACKAGE}: ${targets.length === 0 ? 'no application target' : targetName ? `no application target named ${targetName}` : `${targets.length} application targets (${targets.map(t => t.name).join(', ')}); name one`}`);
  const project = toolkit.findProjectObject(text);
  if (!project) throw new Error(`${PACKAGE}: no PBXProject root object`);

  // This package's product dependencies already in the project (ours by product name), and their build files.
  const existing = new Map();
  toolkit.forEachObjectInSection(text, 'XCSwiftPackageProductDependency', object => {
    const name = fieldValue(text, object, 'productName');
    if (name && name.startsWith(PRODUCT_PREFIX)) existing.set(name, object.uuid);
  });
  const buildFileOf = new Map();
  toolkit.forEachObjectInSection(text, 'PBXBuildFile', object => {
    const ref = /^([0-9A-F]{24})/i.exec(fieldValue(text, object, 'productRef') ?? '')?.[1];
    if (ref) buildFileOf.set(ref, object.uuid);
  });
  // Gone from the list: the dependency object, its build file, and every list line naming them.
  for (const [name, depUuid] of existing) {
    if (wanted.includes(name)) continue;
    const buildFile = buildFileOf.get(depUuid);
    text = toolkit.removeArrayMembersByUuid(text, [depUuid, ...(buildFile ? [buildFile] : [])]);
    text = toolkit.removeObjectByUuid(text, depUuid);
    if (buildFile) text = toolkit.removeObjectByUuid(text, buildFile);
  }
  const fresh = wanted.filter(name => !existing.has(name));
  if (fresh.length === 0) return text;

  // The package reference (one per project, shared by every product): React Native's own reference to the same path
  // when it wrote one, else this file's.
  let packageRef = null;
  toolkit.forEachObjectInSection(text, 'XCLocalSwiftPackageReference', object => {
    if (fieldValue(text, object, 'relativePath') === PACKAGE_PATH) packageRef = object.uuid;
  });
  const refComment = `XCLocalSwiftPackageReference "${PACKAGE_PATH}"`;
  if (!packageRef) {
    packageRef = uuid('XCLocalSwiftPackageReference', PACKAGE_PATH);
    text = toolkit.insertObjectsIntoSection(text, 'XCLocalSwiftPackageReference', toolkit.serializeEntry({uuid: packageRef, comment: refComment, fields: {isa: 'XCLocalSwiftPackageReference', relativePath: toolkit.quoteIfNeeded(PACKAGE_PATH)}}));
    text = toolkit.addArrayMembers(text, toolkit.findProjectObject(text), 'packageReferences', [{uuid: packageRef, comment: refComment}]);
  }
  const products = fresh.map(name => ({name, depUuid: uuid('XCSwiftPackageProductDependency', name), buildFileUuid: uuid('PBXBuildFile', name)}));
  text = toolkit.insertObjectsIntoSection(text, 'XCSwiftPackageProductDependency', products.map(p => toolkit.serializeEntry({uuid: p.depUuid, comment: p.name, fields: {isa: 'XCSwiftPackageProductDependency', package: `${packageRef} /* ${refComment} */`, productName: toolkit.quoteIfNeeded(p.name)}})).join('\n'));
  text = toolkit.insertObjectsIntoSection(text, 'PBXBuildFile', products.map(p => toolkit.serializeEntry({uuid: p.buildFileUuid, comment: `${p.name} in Frameworks`, fields: {isa: 'PBXBuildFile', productRef: `${p.depUuid} /* ${p.name} */`}})).join('\n'));
  // The target object moved with the insertions: look it up again by uuid.
  const targetObject = toolkit.findObjectByUuid(text, target.uuid);
  text = toolkit.addArrayMembers(text, targetObject, 'packageProductDependencies', products.map(p => ({uuid: p.depUuid, comment: p.name})));
  // The target's Frameworks phase (its first PBXFrameworksBuildPhase among buildPhases).
  const phases = toolkit.findField(text, toolkit.findObjectByUuid(text, target.uuid), 'buildPhases')?.value ?? '';
  const frameworks = [...phases.matchAll(/([0-9A-F]{24}) \/\* ([^*]*) \*\//gi)].map(match => match[1]).find(phaseUuid => {
    const phase = toolkit.findObjectByUuid(text, phaseUuid);
    return phase && /isa = PBXFrameworksBuildPhase;/.test(text.slice(phase.bodyOpen, phase.bodyClose));
  });
  if (!frameworks) throw new Error(`${PACKAGE}: the ${target.name} target has no Frameworks build phase to link the capability products in`);
  text = toolkit.addArrayMembers(text, toolkit.findObjectByUuid(text, frameworks), 'files', products.map(p => ({uuid: p.buildFileUuid, comment: `${p.name} in Frameworks`})));
  return text;
}

/** The .xcodeproj folder under `iosDir` (one), its pbxproj path and whether React Native's SwiftPM marker is inside it. */
function locateProject(iosDir) {
  const projects = fs.existsSync(iosDir) ? fs.readdirSync(iosDir).filter(name => name.endsWith('.xcodeproj')) : [];
  if (projects.length !== 1) throw new Error(`${PACKAGE}: ${projects.length === 0 ? 'no' : `${projects.length}`} .xcodeproj in ${iosDir}`);
  return {pbxproj: path.join(iosDir, projects[0], 'project.pbxproj'), spmIntegrated: fs.existsSync(path.join(iosDir, projects[0], SPM_MARKER)), hasPodfile: fs.existsSync(path.join(iosDir, 'Podfile'))};
}

/** Links the capabilities in the iOS project at `iosDir` (returns what changed, for the caller's log). */
function linkCapabilities(iosDir, capabilities, options = {}) {
  const {pbxproj, spmIntegrated} = locateProject(iosDir);
  if (!spmIntegrated && !options.force) throw new Error(`${PACKAGE}: ${iosDir} has no ${SPM_MARKER}: run \`npx react-native spm\` first (it resolves this package at ${PACKAGE_PATH}), or pass --force`);
  const toolkit = toolkitFrom(options.projectRoot ?? path.dirname(iosDir));
  const before = fs.readFileSync(pbxproj, 'utf8');
  const after = applySwiftPackageProducts(before, capabilities, toolkit, options.target);
  if (after !== before) fs.writeFileSync(pbxproj, after);
  const linked = linkedCapabilities(capabilities);
  return {changed: after !== before, linked, products: linked.map(productName)};
}

function main(argv) {
  const args = [...argv];
  const options = {};
  const capabilities = [];
  while (args.length) {
    const arg = args.shift();
    if (arg === '--project') options.project = args.shift();
    else if (arg === '--target') options.target = args.shift();
    else if (arg === '--force') options.force = true;
    else if (arg.startsWith('--')) throw new Error(`${PACKAGE}: unknown option ${arg}`);
    else capabilities.push(arg);
  }
  const iosDir = path.resolve(options.project ?? 'ios');
  const result = linkCapabilities(iosDir, capabilities, {...options, projectRoot: path.dirname(iosDir)});
  console.log(`[astryx] capabilities (Swift package): ${result.linked.length ? result.linked.join(', ') : '(core only)'}${result.changed ? '' : ' (already linked)'}`);
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

/** Whether the iOS project at `iosDir` is one React Native integrated with Swift Package Manager (its marker). */
function isSwiftPackageProject(iosDir) {
  try {
    return locateProject(iosDir).spmIntegrated;
  } catch {
    return false;
  }
}

module.exports = {applySwiftPackageProducts, linkCapabilities, locateProject, isSwiftPackageProject, productName, linkedCapabilities, toolkitFrom, PACKAGE_PATH, SPM_MARKER};
