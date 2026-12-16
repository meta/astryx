// Copyright (c) Meta Platforms, Inc. and affiliates.

// The declaration documents and the checks the config plugin (index.js) and the repository checker share;
// declarations/schema.json is the editor's view of the same rules. Two document kinds, told apart by `schemaVersion`:
//
//   format 1 — a capability of this package (declarations/<capability>.json): what an app's native shell declares when
//     the capability is listed, plus the entry's typed interface, test double and contract suite (`testing`);
//   format 2 — a platform extension (`astryx-extension.json` at an extension package's root, named by its package.json
//     `astryxExtension`): the contract a third-party package declares to the platform — its name, version and platform
//     range; its native module and view names, each carrying the reserved `AstryxExt` prefix; the typed interface its
//     entry satisfies and the in-memory test double it ships (`testing.interface`, `testing.double`); and the permissions
//     it needs (`ios.usageStrings`, `android.permissions`), which the plugin writes exactly as it writes a capability's.
//     Nothing else is written for an extension: React Native autolinking links its code, and the keys the plugin writes
//     only for the Astryx capability owning them (background modes, the web capability's keys, the cleartext network config,
//     `configChanges`) are refused in an extension's file. A Preview project is never served an extension and can never
//     use its permissions (the app's shell holds them for the app runtime; a project's calls stop at the module boundary),
//     so the file has no Preview slot: a `preview` key anywhere in it is refused, as is any key the format does not list.
//
// Every check here answers a list of findings (strings naming the file and the field); the plugin turns a non-empty
// list into a prebuild failure, the checker into a finding.
'use strict';

const fs = require('fs');
const path = require('path');

const CAPABILITY_FORMAT = 1;
const EXTENSION_FORMAT = 2;
/** The native-name prefix reserved for extensions: a project runtime refuses it before any table. */
const RESERVED_PREFIX = 'AstryxExt';
/** An extension name: 2 to 32 characters, lower-case letters, digits and hyphens, starting with a letter and ending with a letter or digit. */
const EXTENSION_NAME = /^[a-z][a-z0-9-]{0,30}[a-z0-9]$/;
const NATIVE_NAME = /^AstryxExt[A-Z][A-Za-z0-9]*$/;
/** An iOS usage-description key, and only such a key: the one kind of Info.plist key an extension may declare. */
const USAGE_KEY = /^NS[A-Za-z0-9]+UsageDescription$/;
/**
 * The usage-description keys an extension's declaration may give a default purpose string: hardware-class access (a
 * sensor, a radio, the local network). Every other key is consent-grade (location, microphone, speech, contacts,
 * calendars, photos, health, tracking, …): the extension declares it without a default and the app supplies
 * `permissions.<option>`, so a purpose string a reviewer reads is always the app's own words.
 */
const HARDWARE_CLASS_USAGE_KEYS = [
  'NSBluetoothAlwaysUsageDescription',
  'NSBluetoothPeripheralUsageDescription',
  'NSCameraUsageDescription',
  'NSLocalNetworkUsageDescription',
  'NSMotionUsageDescription',
  'NSNFCReaderUsageDescription',
];
const OPTION = /^[a-z][A-Za-z0-9]*$/;
const PERMISSION_NAME = /^[A-Za-z][A-Za-z0-9_.]*$/;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
/** A package `exports` key: `.` or `./a/b`. */
const EXPORTS_KEY = /^\.(?:\/[A-Za-z0-9_.-]+)*$/;
/**
 * A semver range in the forms accepted here: one caret, tilde, comparator or exact version (`^0.2`, `~0.1.0`, `>=0.1.0`,
 * `0.1.0`), a space-separated conjunction of them (`>=0.1.0 <0.3.0`), an `x` range (`0.1.x`) or `*`. Hyphen ranges
 * (`0.1.0 - 0.3.0`) and `||` unions are not accepted (write the conjunction); satisfaction is checked at registration.
 */
const RANGE = /^(?:\*|x|X|(?:(?:\^|~|>=?|<=?|=)?\s*v?\d+(?:\.(?:\d+|x|X|\*)){0,2}(?:-[0-9A-Za-z.-]+)?)(?:\s+(?:(?:\^|~|>=?|<=?|=)?\s*v?\d+(?:\.(?:\d+|x|X|\*)){0,2}(?:-[0-9A-Za-z.-]+)?))*)$/;

const EXTENSION_KEYS = ['$schema', 'schemaVersion', 'extension', 'version', 'platform', 'summary', 'modules', 'views', 'testing', 'ios', 'android'];
const EXTENSION_IOS_KEYS = ['frameworks', 'usageStrings'];
const EXTENSION_ANDROID_KEYS = ['libraries', 'permissions', 'components', 'features'];
const USAGE_STRING_KEYS = ['key', 'option', 'default', 'note'];
const PERMISSION_KEYS = ['name', 'maxSdkVersion', 'note'];
/** Keys a capability declaration carries that the plugin writes only for the Astryx capability owning them. */
const CAPABILITY_ONLY = {
  '': ['capability', 'status', 'reserved', 'internal'],
  ios: ['backgroundModes', 'infoPlist', 'urlScheme'],
  android: ['mainActivityConfigChanges', 'redirectActivity', 'cleartextNetworkConfig', 'manifestEntries'],
};

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isStringArray = value => Array.isArray(value) && value.every(item => typeof item === 'string');

/**
 * The `testing` field of a declaration — `{interface, double, contract}`, each `{entry, name}` — validated: one object,
 * or an array of them where `single` is false (a capability declaration covering several entries). `contractRequired`
 * false lets an extension leave its contract suite out; `exportsKeys` (the owning package's `exports` keys) checks each
 * `entry` against them when given. Answers the findings, prefixed with `where`.
 */
function validateContractFields(testing, where, {contractRequired = true, exportsKeys = null, single = false} = {}) {
  const findings = [];
  if (testing === undefined) return [`${where}: no \`testing\` field (the entry's typed interface and test double${contractRequired ? ' and contract suite' : ''})`];
  if (Array.isArray(testing) && single) return [`${where}: \`testing\` is one object here (one entry), not an array`];
  if (Array.isArray(testing) && testing.length === 0) return [`${where}: \`testing\` is an empty array`];
  const list = Array.isArray(testing) ? testing : [testing];
  list.forEach((field, index) => {
    const label = `${where}${Array.isArray(testing) ? `[${index}]` : ''}`;
    if (!isObject(field)) {
      findings.push(`${label}: testing is {interface, double${contractRequired ? ', contract' : ', contract?'}}`);
      return;
    }
    const unknown = Object.keys(field).filter(key => !['interface', 'double', 'contract'].includes(key));
    if (unknown.length) findings.push(`${label}: testing has unknown keys ${unknown.join(', ')} (the keys are interface, double, contract)`);
    for (const key of ['interface', 'double', 'contract']) {
      const ref = field[key];
      if (ref === undefined) {
        if (key !== 'contract' || contractRequired) findings.push(`${label}: testing.${key} is missing (${key === 'interface' ? 'the typed interface the entry satisfies' : key === 'double' ? 'the in-memory test double' : 'the contract suite'})`);
        continue;
      }
      if (!isObject(ref) || typeof ref.entry !== 'string' || typeof ref.name !== 'string') {
        findings.push(`${label}: testing.${key} is {entry, name}`);
        continue;
      }
      const extra = Object.keys(ref).filter(name => !['entry', 'name'].includes(name));
      if (extra.length) findings.push(`${label}: testing.${key} has unknown keys ${extra.join(', ')} (the keys are entry, name)`);
      if (!IDENTIFIER.test(ref.name)) findings.push(`${label}: testing.${key}.name \`${ref.name}\` is not an identifier`);
      if (!EXPORTS_KEY.test(ref.entry)) findings.push(`${label}: testing.${key}.entry \`${ref.entry}\` is not an exports key (\`.\` or \`./<subpath>\`)`);
      else if (exportsKeys && !exportsKeys.has(ref.entry)) findings.push(`${label}: testing.${key}.entry \`${ref.entry}\` is not an exports key of the package (${[...exportsKeys].join(', ') || 'none'})`);
    }
  });
  return findings;
}

/** Every object key named for Preview, anywhere in `value` (a declaration has no Preview slot), as `path.to.key`. */
function previewKeys(value, prefix = '') {
  if (Array.isArray(value)) return value.flatMap((item, index) => previewKeys(item, `${prefix}[${index}]`));
  if (!isObject(value)) return [];
  return Object.entries(value).flatMap(([key, child]) => {
    const here = prefix ? `${prefix}.${key}` : key;
    return [...(/^preview/i.test(key) ? [here] : []), ...previewKeys(child, here)];
  });
}

/**
 * A platform extension's declaration (format 2), validated: the format, the name, the version (equal to the package's
 * when `packageJson` is given), the platform range, the `AstryxExt` prefix on every module and view name, the three
 * contract fields — `testing.interface` and `testing.double` (one object; `entry` an `exports` key of the package when
 * `packageJson` carries them), `ios.usageStrings` (usage-description keys only, one option each) and
 * `android.permissions` (`uses-permission` names) — and the refusals: a Preview slot by any name, a capability-only key,
 * an unknown key. Answers the findings, prefixed with `where`.
 */
function validateExtensionDeclaration(decl, where, {packageJson = null} = {}) {
  const findings = [];
  const at = (field, message) => findings.push(`${where}: ${field ? `${field} ` : ''}${message}`);
  if (!isObject(decl)) return [`${where}: is not an object`];
  if (decl.schemaVersion !== EXTENSION_FORMAT) at('schemaVersion', `is ${JSON.stringify(decl.schemaVersion)}; an extension declaration is format ${EXTENSION_FORMAT}${decl.capability !== undefined ? ' (a capability declaration cannot be listed as an extension)' : ''}`);
  for (const key of previewKeys(decl)) at(key, 'names Preview: extensions are never served to Preview projects and a project can never use their permissions, so a declaration has no Preview slot');
  const capabilityOnly = [...CAPABILITY_ONLY[''].filter(key => decl[key] !== undefined), ...['ios', 'android'].flatMap(block => (isObject(decl[block]) ? CAPABILITY_ONLY[block].filter(key => decl[block][key] !== undefined).map(key => `${block}.${key}`) : []))];
  for (const key of capabilityOnly) at(key, 'is capability-only: the plugin writes it only for the Astryx capability that owns it, never for an extension');
  const unknown = Object.keys(decl).filter(key => !EXTENSION_KEYS.includes(key) && !CAPABILITY_ONLY[''].includes(key) && !/^preview/i.test(key));
  if (unknown.length) at('', `has unknown keys ${unknown.join(', ')} (the keys are ${EXTENSION_KEYS.filter(key => key !== '$schema').join(', ')})`);
  if (typeof decl.extension !== 'string' || !EXTENSION_NAME.test(decl.extension)) at('extension', `${JSON.stringify(decl.extension)} is not an extension name (lower-case letters, digits and hyphens, 2 to 32 characters, starting with a letter and ending with a letter or digit)`);
  if (typeof decl.version !== 'string' || !decl.version.trim()) at('version', 'is missing (the extension package\'s version)');
  else if (packageJson && typeof packageJson.version === 'string' && packageJson.version !== decl.version) at('version', `${decl.version} differs from the package's ${packageJson.version}`);
  if (typeof decl.platform !== 'string' || !RANGE.test(decl.platform.trim())) at('platform', `${JSON.stringify(decl.platform)} is not a semver range over @astryxdesign/react-native in an accepted form (\`^0.2\`, \`~0.1.0\`, \`>=0.1.0 <0.3.0\`, \`0.1.x\`, \`*\`; no hyphen ranges or ||)`);
  const names = [];
  for (const key of ['modules', 'views']) {
    if (!isStringArray(decl[key])) {
      at(key, `is missing (the native ${key === 'modules' ? 'module' : 'component'} names, each starting with ${RESERVED_PREFIX}; \`[]\` for none)`);
      continue;
    }
    for (const name of decl[key]) {
      if (!NATIVE_NAME.test(name)) at(key, `${name} does not carry the reserved ${RESERVED_PREFIX} prefix (${RESERVED_PREFIX}<Name>: a project runtime refuses it by construction)`);
      if (names.includes(name)) at(key, `${name} is listed twice`);
      names.push(name);
    }
  }
  const exportsKeys = packageJson && isObject(packageJson.exports) ? new Set(Object.keys(packageJson.exports)) : null;
  findings.push(...validateContractFields(decl.testing, where, {contractRequired: false, exportsKeys, single: true}));
  // iOS permissions: usage-description keys, one plugin option each.
  if (!isObject(decl.ios)) at('ios', 'is missing ({usageStrings: [...]}: the iOS permissions, `[]` for none)');
  else {
    const extra = Object.keys(decl.ios).filter(key => !EXTENSION_IOS_KEYS.includes(key) && !CAPABILITY_ONLY.ios.includes(key) && !/^preview/i.test(key));
    if (extra.length) at('ios', `has unknown keys ${extra.join(', ')} (the keys are ${EXTENSION_IOS_KEYS.join(', ')})`);
    if (decl.ios.frameworks !== undefined && !isStringArray(decl.ios.frameworks)) at('ios.frameworks', 'is an array of framework names');
    if (!Array.isArray(decl.ios.usageStrings)) at('ios.usageStrings', 'is missing (the usage-description keys the extension needs; `[]` for none)');
    else {
      const options = new Map();
      decl.ios.usageStrings.forEach((usage, index) => {
        const field = `ios.usageStrings[${index}]`;
        if (!isObject(usage)) {
          at(field, 'is {key, option, default?}');
          return;
        }
        const unknownKeys = Object.keys(usage).filter(key => !USAGE_STRING_KEYS.includes(key) && !/^preview/i.test(key));
        if (unknownKeys.length) at(field, `has unknown keys ${unknownKeys.join(', ')} (the keys are ${USAGE_STRING_KEYS.join(', ')})`);
        if (typeof usage.key !== 'string' || !USAGE_KEY.test(usage.key)) at(field, `${JSON.stringify(usage.key)} is not a usage-description key (NS…UsageDescription): an extension declares permissions only`);
        if (typeof usage.option !== 'string' || !OPTION.test(usage.option)) at(field, `option ${JSON.stringify(usage.option)} is not a plugin option name (camelCase: \`motion\`)`);
        else if (options.has(usage.option) && options.get(usage.option) !== usage.key) at(field, `option ${usage.option} already names ${options.get(usage.option)} in this declaration: one option names one key`);
        else options.set(usage.option, usage.key);
        if (usage.default !== undefined && (typeof usage.default !== 'string' || !usage.default.trim())) at(field, 'default is a non-empty purpose string when given');
        else if (usage.default !== undefined && typeof usage.key === 'string' && USAGE_KEY.test(usage.key) && !HARDWARE_CLASS_USAGE_KEYS.includes(usage.key)) at(field, `${usage.key} is a consent-grade key and carries no default: the app supplies permissions.${usage.option} (a default is allowed for hardware-class keys only: ${HARDWARE_CLASS_USAGE_KEYS.join(', ')})`);
      });
    }
  }
  // Android permissions: uses-permission names.
  if (!isObject(decl.android)) at('android', 'is missing ({permissions: [...]}: the Android permissions, `[]` for none)');
  else {
    const extra = Object.keys(decl.android).filter(key => !EXTENSION_ANDROID_KEYS.includes(key) && !CAPABILITY_ONLY.android.includes(key) && !/^preview/i.test(key));
    if (extra.length) at('android', `has unknown keys ${extra.join(', ')} (the keys are ${EXTENSION_ANDROID_KEYS.join(', ')})`);
    for (const key of ['libraries', 'components', 'features']) if (decl.android[key] !== undefined && !isStringArray(decl.android[key])) at(`android.${key}`, 'is an array of names');
    if (!Array.isArray(decl.android.permissions)) at('android.permissions', 'is missing (the uses-permission entries the extension needs; `[]` for none)');
    else {
      decl.android.permissions.forEach((permission, index) => {
        const field = `android.permissions[${index}]`;
        if (!isObject(permission)) {
          at(field, 'is {name, maxSdkVersion?}');
          return;
        }
        const unknownKeys = Object.keys(permission).filter(key => !PERMISSION_KEYS.includes(key) && !/^preview/i.test(key));
        if (unknownKeys.length) at(field, `has unknown keys ${unknownKeys.join(', ')} (the keys are ${PERMISSION_KEYS.join(', ')})`);
        if (typeof permission.name !== 'string' || !PERMISSION_NAME.test(permission.name)) at(field, `${JSON.stringify(permission.name)} is not a uses-permission name (android.permission.…)`);
        if (permission.maxSdkVersion !== undefined && !Number.isInteger(permission.maxSdkVersion)) at(field, 'maxSdkVersion is an integer');
      });
    }
  }
  return findings;
}

/** `node_modules/<name>/package.json` from `from` upward, else Node's resolution from there (a hoisted or linked install). */
function findPackageManifest(name, from) {
  for (let dir = path.resolve(from); ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, 'node_modules', name, 'package.json');
    if (fs.existsSync(candidate)) return candidate;
    if (path.dirname(dir) === dir) break;
  }
  try {
    return require.resolve(`${name}/package.json`, {paths: [path.resolve(from)]});
  } catch {
    return null;
  }
}

/**
 * One entry of the plugin's `extensions` option resolved to its declaration: `spec` is a package name (`@acme/astryx-ext-barometer`,
 * found under `node_modules` from the project root upward) or an app-relative directory (`./extensions/thermo`); its
 * `package.json` names the declaration file in `astryxExtension` (a path relative to the package). Answers
 * `{spec, dir, packageJson, file, declaration, findings}` — `findings` from `validateExtensionDeclaration` — or throws
 * when the package or the file cannot be read.
 */
function resolveExtension(spec, projectRoot) {
  const root = path.resolve(projectRoot ?? process.cwd());
  const manifest = /^[./]/.test(spec) || path.isAbsolute(spec) ? path.join(path.resolve(root, spec), 'package.json') : findPackageManifest(spec, root);
  if (!manifest || !fs.existsSync(manifest)) throw new Error(`${/^[./]/.test(spec) ? `directory ${spec} has no package.json` : `package ${spec} is not installed`} (resolved from ${root})`);
  let packageJson;
  try {
    packageJson = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  } catch (error) {
    throw new Error(`${path.relative(root, manifest)} is not JSON (${error.message})`);
  }
  const dir = path.dirname(manifest);
  if (typeof packageJson.astryxExtension !== 'string' || !packageJson.astryxExtension.trim()) throw new Error(`${path.relative(root, manifest) || 'package.json'} names no astryxExtension declaration file: it is not a platform extension`);
  const file = path.resolve(dir, packageJson.astryxExtension);
  if (!file.startsWith(dir + path.sep)) throw new Error(`astryxExtension ${packageJson.astryxExtension} points outside the package`);
  if (!fs.existsSync(file)) throw new Error(`astryxExtension names ${packageJson.astryxExtension}, which does not exist in the package`);
  // The real file too: a symbolic link inside the package must not lead outside it.
  if (!fs.realpathSync(file).startsWith(fs.realpathSync(dir) + path.sep)) throw new Error(`astryxExtension ${packageJson.astryxExtension} is a link to a file outside the package`);
  let declaration;
  try {
    declaration = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${path.relative(root, file)} is not JSON (${error.message})`);
  }
  const where = path.relative(root, file).split(path.sep).join('/');
  return {spec, dir, packageJson, file, declaration, findings: validateExtensionDeclaration(declaration, where, {packageJson})};
}

module.exports = {
  CAPABILITY_FORMAT,
  EXTENSION_FORMAT,
  RESERVED_PREFIX,
  HARDWARE_CLASS_USAGE_KEYS,
  EXTENSION_KEYS,
  CAPABILITY_ONLY,
  validateContractFields,
  validateExtensionDeclaration,
  previewKeys,
  resolveExtension,
};
