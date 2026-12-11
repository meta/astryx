// Copyright (c) Meta Platforms, Inc. and affiliates.

// Exploration-only. What an app's native shell needs for the capabilities it opts in (design note
// opt-in-capabilities-248.md §2 and §7), as pure functions over plain data: the options an app declares in its package.json
// `astryx` block (or, in an app a framework's prebuild generates, its config plugin entry in the app config):
//
//   {
//     "capabilities": ["camera", "pdf"],
//     "permissions": {"camera": "Scan documents into your library"},
//     "privacy": {"displaysAvailableBytes": true},
//     "web": {"callbackScheme": "myapp", "callbackHosts": ["oauth"], "statelessCallbackHosts": ["cert"]},
//     "android": {"fontScaleInPlace": false, "cleartextPolicy": true, "imagePipeline": true},
//     "ios": {"prebuiltCore": false, "hermes": "tuned"},
//     "appearance": {"launchLinkParameter": "mode"},
//     "extensions": ["@acme/astryx-ext-barometer", "./extensions/thermo"]
//   }
//
// The callers: the platform's shell generator (shell/: the generated ios/ and android/) and the CLI's `apply` verb call
// them on the files they write; a host adapter package (a framework's config plugin, beside this package) calls the same
// functions through the internal seam `./internal/config-plugin` (internal.js). This package itself depends on no app
// framework and is no config plugin.
//
// What they write: (1) the listed capabilities' native code opted in — the Podfile helper call (`applyPodfile`; an app
// React Native integrated with Swift Package Manager gets the capability products from swiftpm.js) and the Gradle property
// `astryxCapabilities` (`applyGradleProperties`); (2) the host declarations they need, from declarations/<capability>.json
// (core's always): iOS usage strings (a default each, overridable through `permissions`), background modes, the web
// capability's keys and callback URL type (`applyInfoPlist`), each capability's required-reason API lines into the app's
// privacy manifest (`applyPrivacyManifest`); Android `uses-permission`, the sign-in redirect activity's host-limited intent
// filter, the main activity's `configChanges`, the Preview capability's cleartext network config (`applyAndroidManifest`);
// (3) `normalize` fails when a listed capability needs a purpose string that has neither a default nor an override; (4)
// nothing for capabilities not listed. They merge and never replace: arrays are deduplicated, and a scalar the app
// already sets wins over the default (an override in `permissions` wins over both). Running them again changes nothing.
//
// `extensions` lists platform extensions — packages (or app-relative directories) whose package.json names an
// `astryxExtension` declaration file (declarations/schema.json, format 2; the checks are declarations.js). For each,
// `normalize` validates the declaration — its name, version, platform range, `AstryxExt`-prefixed native names, the typed
// interface and test double it declares (`testing`), and its permissions — and its permissions are written through the
// same path as a capability's: `ios.usageStrings` (a default each, `permissions.<option>` overrides, an app value wins, no
// default and no override fails) and `android.permissions`. Nothing else is written for an extension — React Native
// autolinking links its code, so the Podfile helper call and the Gradle property stay capability-only — and one notice per
// extension names the keys it declares (`extensionNotices`). A Preview project is never served an extension and never
// granted its permissions: a declaration carrying a Preview slot, a capability-only key or an unknown key is refused.
//
// `web.projectCallbackHosts` (optional, exact shape checked): the project callback table, written to Info.plist
// `AstryxAuthProjectCallbackHosts` and the redirect activity's meta-data, merged by host with the app's own entries.
// `android.cleartextPolicy` and `android.imagePipeline` (optional booleans; `previewImagePipeline` deprecated): the install
// hooks' `<application>` meta-data opt-outs (README "Install hooks") — `false` writes `disabled`, `true` writes `on`, unset
// leaves the app's own entry; the Preview one only with the `preview` capability listed.
//
// The options' shape is options.schema.json (keys, types, the scheme's grammar, the project hosts' shape): normalize()
// validates against it first (schema.js, no dependency) and fails on the first problem, an unknown key listing the allowed
// ones, then checks what a schema cannot know — the capability names and the permission option names come from
// declarations/ (and the listed extensions'), the authorize prefixes must be https endpoints, each extension must resolve
// to a valid declaration. The functions take and return plain data — plus a `context` (`{projectRoot}`, where
// `extensions` entries are resolved from; default: the working directory); plugin.test.cjs runs them.
'use strict';

const fs = require('fs');
const path = require('path');
const {resolveExtension} = require('./declarations');
const {validate} = require('./schema');

// The package and the native link names: one source shared with the runtime's messages (src/navigation/names.ts).
const PACKAGE = require('../src/platform-packages.json').core;
const {podfileHelper: PODFILE_HELPER, gradleProperty: GRADLE_PROPERTY} = require('../src/capabilityLinkNames.json');
// This package's folder: the plugin lives in <package>/platform/plugin. What the app writes to find the package derives
// from here, never from a fixed name: the package installs under its open name, a registry's own name
// (`<scope>/astryx-react-native`) or an npm alias of either.
const PACKAGE_ROOT = path.resolve(__dirname, '..', '..');
// The capabilities, from declarations/<capability>.json (one source; adding one is a declarations entry and its folders).
const DECLARATIONS = path.join(__dirname, '..', 'declarations');
const CAPABILITIES = fs.readdirSync(DECLARATIONS).filter(name => name.endsWith('.json') && !['schema.json', 'index.json', 'core.json'].includes(name)).map(name => name.slice(0, -5)).sort();
// A declaration with `status: "reserved"` (a name held for a later release): accepted in `capabilities`, declares nothing,
// and is left out of the native opt-in (the Podfile helper call and the Gradle property) — there is nothing to link.
const RESERVED = CAPABILITIES.filter(name => JSON.parse(fs.readFileSync(path.join(DECLARATIONS, `${name}.json`), 'utf8')).status === 'reserved');
/** The capabilities' names as the plugin lists them to an app: an internal one (the project host) says it is host-only. */
const CAPABILITY_LISTING = CAPABILITIES.map(name => (JSON.parse(fs.readFileSync(path.join(DECLARATIONS, `${name}.json`), 'utf8')).internal ? `${name} (host-only: the host app)` : name)).join(', ');
const URL_NAME = 'org.astryx.platform.auth';
const PODFILE_MARK = '# @astryxdesign/react-native capabilities';
// The marker canary.1 wrote (the one-package rename): its lines are removed too, so a re-prebuild without --clean or a
// bare app's Podfile does not keep a require of a package that is gone.
const LEGACY_PODFILE_MARK = '# @astryx-exploration/react-native-platform capabilities';
const REDIRECT_ACTIVITY = 'org.astryx.platform.web.AstryxAuthRedirectActivity';
const STATELESS_META = 'org.astryx.platform.auth.statelessCallbackHosts';
const PROJECT_META = 'org.astryx.platform.auth.projectCallbackHosts';
const NETWORK_CONFIG = 'astryx_network_security_config';
// The install hooks' `<application>` meta-data (core's plain-http rule; the Preview capability's image pipeline).
const CLEARTEXT_POLICY_META = 'org.astryx.platform.cleartextPolicy';
/** The launch link's appearance opt-in (AstryxAppearance; core's AstryxLaunchLinkAppearance.kt / AstryxAppearance.mm). */
const APPEARANCE_LAUNCH_LINK_META = 'org.astryx.platform.appearance.launchLinkParameter';
const APPEARANCE_LAUNCH_LINK_KEY = 'AstryxAppearanceLaunchLinkParameter';
const IMAGE_PIPELINE_META = 'org.astryx.platform.imagePipeline';
/** The image pipeline's key before the set-up moved to core (deprecated option `android.previewImagePipeline`, one minor). */
const PREVIEW_IMAGE_PIPELINE_META = 'org.astryx.platform.preview.imagePipeline';

/** One capability's declarations (format version 1; keys the plugin does not read are ignored: the format is versioned). */
function declarations(name) {
  const decl = JSON.parse(fs.readFileSync(path.join(DECLARATIONS, `${name}.json`), 'utf8'));
  if (decl.schemaVersion !== 1) throw new Error(`${PACKAGE}: declarations/${name}.json is format ${decl.schemaVersion}; this plugin reads format 1`);
  return decl;
}

/** The options' shape: keys, types, the scheme's grammar and the project hosts' shape (its TypeScript view is index.d.ts). */
const OPTIONS_SCHEMA = require('./options.schema.json');

/** What a declaration is called in a message: `the camera capability`, `extension "barometer"`. */
const labelOf = decl => (decl.extension !== undefined ? `extension "${decl.extension}"` : `the ${decl.capability} capability`);
/** The owner a declaration's usage strings are filed under: `core`, a capability name, `ext:<name>`. */
const ownerOf = decl => (decl.extension !== undefined ? `ext:${decl.extension}` : decl.capability);

/**
 * The plugin's options, checked: the shape against options.schema.json (an unknown key fails naming the allowed ones; a
 * wrong type, a malformed scheme or a malformed project host fails too), then the capability list (sorted, known names
 * only), the extension list (each entry resolved to its declaration from `context.projectRoot` and validated) and the
 * per-capability permission strings against declarations/. Options for a capability the app did not list are reported
 * in `warnings` (the caller prints them once).
 */
function normalize(options, context = {}) {
  const fail = message => {
    throw new Error(`${PACKAGE}: ${message}`);
  };
  const given = options ?? {};
  // The first problem fails the prebuild; two are worded with what the schema cannot know.
  const [problem] = validate(OPTIONS_SCHEMA, given, 'options');
  if (problem?.path === 'capabilities' && problem.keyword === 'type') fail(`capabilities must be an array of names (the capabilities are ${CAPABILITY_LISTING})`);
  if (problem?.path === 'web.callbackScheme' && problem.keyword === 'pattern') fail(`web.callbackScheme ${JSON.stringify(given.web.callbackScheme)} is not a lower-case URL scheme (letters, digits, + . -; no "://")`);
  if (problem?.path === 'extensions' && problem.keyword === 'type') fail('extensions must be an array of package names or app-relative directories');
  if (problem?.path === 'appearance.launchLinkParameter' && problem.keyword === 'pattern') fail(`appearance.launchLinkParameter ${JSON.stringify(given.appearance.launchLinkParameter)} is not a query parameter name (letters, digits, _ . ~ -)`);
  if (/^extensions\[\d+\]$/.test(problem?.path ?? '')) fail(`extensions lists ${JSON.stringify(given.extensions[Number(/\d+/.exec(problem.path)[0])])}, not a package name or directory`);
  if (problem) fail(problem.message);
  const list = (given.capabilities ?? []).map(name => name.trim().toLowerCase()).filter(Boolean);
  const unknown = list.filter(name => !CAPABILITIES.includes(name));
  if (unknown.length) fail(`unknown capabilities ${unknown.join(', ')} (the capabilities are ${CAPABILITY_LISTING})`);
  const capabilities = [...new Set(list)].sort();
  const warnings = [];
  const linked = capabilities.filter(name => !RESERVED.includes(name));
  // The extensions: each a package name or an app-relative directory (the schema: non-empty strings), its declaration
  // read and validated; a declaration that fails validation, a package that is not an extension and two packages
  // declaring one extension name fail.
  const specs = (given.extensions ?? []).map(spec => spec.trim()).filter(Boolean);
  const extensions = [];
  for (const spec of [...new Set(specs)]) {
    let resolved;
    try {
      resolved = resolveExtension(spec, context.projectRoot);
    } catch (error) {
      fail(`extensions "${spec}": ${error.message}`);
    }
    if (resolved.findings.length) fail(`extensions "${spec}" is not a valid extension declaration:\n  ${resolved.findings.join('\n  ')}`);
    const taken = extensions.find(entry => entry.name === resolved.declaration.extension);
    if (taken) fail(`extensions "${spec}" and "${taken.spec}" both declare the extension "${taken.name}"`);
    extensions.push({spec, name: resolved.declaration.extension, file: resolved.file, declaration: resolved.declaration});
  }
  extensions.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const permissions = given.permissions ?? {};
  // The usage-string options each capability's and each listed extension's declarations name (`ios.usageStrings[].option`),
  // and the one-option-one-key rule across them: an extension's option names the key a capability already uses for it,
  // and never a capability's option for another key, so `permissions.<option>` can never set two keys or the wrong one.
  const optionOwners = new Map();
  const keyOfOption = new Map();
  const optionOfKey = new Map();
  for (const decl of [...['core', ...CAPABILITIES].map(declarations), ...extensions.map(entry => entry.declaration)]) {
    const owner = ownerOf(decl);
    for (const usage of decl.ios.usageStrings ?? []) {
      optionOwners.set(usage.option, [...(optionOwners.get(usage.option) ?? []), owner]);
      const key = keyOfOption.get(usage.option);
      if (key && key.key !== usage.key) fail(`${labelOf(decl)} declares permissions.${usage.option} for ${usage.key}, but ${key.owner} uses that option for ${key.key}: one option names one key`);
      const option = optionOfKey.get(usage.key);
      if (option && option.option !== usage.option) fail(`${labelOf(decl)} declares ${usage.key} under permissions.${usage.option}, but ${option.owner} declares it under permissions.${option.option}: use the same option`);
      keyOfOption.set(usage.option, {key: usage.key, owner});
      optionOfKey.set(usage.key, {option: usage.option, owner});
    }
  }
  for (const [key, value] of Object.entries(permissions)) {
    if (!optionOwners.has(key)) fail(`permissions has unknown key ${key} (the keys are ${[...optionOwners.keys()].sort().join(', ')})`);
    // A string per key now (the schema); `{default, locales}` is reserved for a later release. Blank is as good as absent.
    if (!value.trim()) fail(`permissions.${key} must be a non-empty string`);
    const owners = optionOwners.get(key);
    // A listed extension's owner is always listed (only listed extensions are read); `core` always is.
    if (!owners.includes('core') && !owners.some(owner => capabilities.includes(owner) || owner.startsWith('ext:'))) warnings.push(`permissions.${key} is set but ${owners.join(' / ')} is not listed: it is ignored`);
  }
  // `privacy.<option>`: the app-reason options the capabilities' declarations name (`ios.privacy.accessedApiTypes[]
  // .appReasons[].option`), each adding one reason code to the app's manifest when true.
  const privacy = given.privacy ?? {};
  const privacyOwners = new Map();
  for (const decl of ['core', ...CAPABILITIES].map(declarations)) {
    for (const entry of decl.ios.privacy?.accessedApiTypes ?? []) for (const appReason of entry.appReasons ?? []) privacyOwners.set(appReason.option, [...(privacyOwners.get(appReason.option) ?? []), decl.capability]);
  }
  for (const [key, value] of Object.entries(privacy)) {
    if (!privacyOwners.has(key)) fail(`privacy has unknown key ${key} (the keys are ${[...privacyOwners.keys()].sort().join(', ')})`);
    const owners = privacyOwners.get(key);
    if (value && !owners.includes('core') && !owners.some(owner => capabilities.includes(owner))) warnings.push(`privacy.${key} is set but ${owners.join(' / ')} is not listed: it is ignored`);
  }
  const web = given.web ?? {};
  if (Object.keys(web).length && !capabilities.includes('web')) warnings.push('web options are set but the web capability is not listed: they are ignored');
  const android = given.android ?? {};
  // The project host keeps projects' images apart through the pipeline's per-project cache keys (core's install hook,
  // images/ProjectCacheKey): an app that hosts Preview cannot turn it off — a hard error naming the key, not a warning.
  // The plain-http rule (cleartextPolicy) off is the app's call, but it widens every OkHttp client to plain http: a warning.
  if (capabilities.includes('preview') && (android.imagePipeline === false || android.previewImagePipeline === false)) {
    fail(`android.${android.imagePipeline === false ? 'imagePipeline' : 'previewImagePipeline'}: false cannot be set with the preview capability listed: the project host's per-project image cache is what keeps projects' images apart; remove the key (or the preview capability)`);
  }
  if (android.cleartextPolicy === false) warnings.push('android.cleartextPolicy: false turns the plain-http rule off for every React Native OkHttp client in the app (plain http to any host, not only development servers): keep it on unless the app needs cleartext elsewhere');
  if (web.claimsOpenURL !== undefined) warnings.push('web.claimsOpenURL is deprecated and read for one minor: no Info.plist key turns the sign-in\'s URL claim on any more; the app\'s scene and app delegates make the call (AstryxOpenURLClaim.h), the generated shell\'s classes do, and a framework\'s adapter package writes it into the delegates it generates (false leaves those edits out). Removed in 0.8.0.');
  if (android.previewImagePipeline !== undefined && !capabilities.includes('preview')) warnings.push('android.previewImagePipeline is set but the preview capability is not listed: it is ignored');
  if (android.previewImagePipeline !== undefined) warnings.push('android.previewImagePipeline is deprecated (the image pipeline set-up moved to core): set android.imagePipeline; the old key is read for one minor');
  const ios = given.ios ?? {};
  const appearance = given.appearance ?? {};
  const projectHosts = checkProjectHosts(web.projectCallbackHosts);
  return {
    capabilities,
    /** The listed capabilities with native code to opt in (the reserved ones left out). */
    linked,
    /** The listed extensions, sorted by name: `{spec, name, file, declaration}` each; their permissions are written, nothing is linked (autolinking's job). */
    extensions,
    permissions,
    privacy,
    warnings,
    web: {
      callbackScheme: web.callbackScheme ?? null,
      // The sign-in hosts on the callback scheme: `oauth` (project callbacks, `oauth/<namespace>`), the app's own
      // (`callbackHosts`) and each project callback host's (`projectCallbackHosts[].host`). No other default.
      callbackHosts: [...new Set(['oauth', ...(web.callbackHosts ?? []), ...projectHosts.map(entry => entry.host)])],
      projectCallbackHosts: projectHosts,
      statelessCallbackHosts: web.statelessCallbackHosts ?? [],
      /** Deprecated (read for one minor): false leaves an adapter package's open-URL claim edits out of the app's delegates. */
      claimsOpenURL: web.claimsOpenURL !== false,
      privateHardening: web.privateHardening === true,
    },
    /**
     * React Native's core on iOS: built from source (the default) unless the app opts in to the prebuilt core. Hermes for
     * Release builds: `tuned` (the default: the -O3 + ThinLTO engine when one is available) or `stock`.
     */
    ios: {prebuiltCore: ios.prebuiltCore === true, hermes: ios.hermes === 'stock' ? 'stock' : 'tuned'},
    /** The launch link's query parameter (AstryxAppearance), or null: not opted in (the app's own entry stays). */
    appearance: {launchLinkParameter: appearance.launchLinkParameter ?? null},
    android: {
      fontScaleInPlace: android.fontScaleInPlace === true,
      /** The two meta-data opt-outs: `true` / `false` written as `on` / `disabled`; null leaves the app's own entry. */
      cleartextPolicy: typeof android.cleartextPolicy === 'boolean' ? android.cleartextPolicy : null,
      imagePipeline: typeof android.imagePipeline === 'boolean' ? android.imagePipeline : null,
      previewImagePipeline: typeof android.previewImagePipeline === 'boolean' ? android.previewImagePipeline : null,
    },
  };
}

/** A build-setting reference a generated shell fills at build time (platform/shell): `$(NAME)`. */
const SETTING_REFERENCE = /^\$\([A-Z_][A-Z0-9_]*\)$/;

/**
 * `web.projectCallbackHosts`, checked for what the web capability reads beyond the shape options.schema.json holds
 * (README "A project's callback names its own namespace"): each `authorize` prefix is an https endpoint with a path
 * (http only to this device) and `clientShape` compiles. A bad entry fails the prebuild: this table decides which
 * namespace-less callbacks a project may receive.
 */
function checkProjectHosts(value) {
  if (value === undefined) return [];
  const bad = message => {
    throw new Error(`${PACKAGE}: web.projectCallbackHosts${message}`);
  };
  return value.map((entry, index) => {
    const at = `[${index}]`;
    for (const prefix of entry.authorize) {
      // A build-setting reference (`$(ASTRYX_SSO_AUTHORIZE)`): a generated shell's Info.plist and Gradle fill it at build
      // time from the local environment; unset it stays no URL and admits nothing (the native side checks https again).
      if (SETTING_REFERENCE.test(String(prefix))) continue;
      let url;
      try {
        url = new URL(String(prefix));
      } catch {
        bad(`${at}.authorize ${JSON.stringify(prefix)} is not a URL`);
      }
      const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
      if (url.protocol !== 'https:' && !local) bad(`${at}.authorize ${prefix} is not https (http only to this device)`);
      if (url.pathname === '/' || url.pathname === '') bad(`${at}.authorize ${prefix} is an origin root: list the endpoint's path`);
      if (url.search || url.hash || url.username || url.password) bad(`${at}.authorize ${prefix} carries a query, fragment or user info`);
    }
    if (entry.clientShape !== undefined) {
      try {
        new RegExp(entry.clientShape);
      } catch {
        bad(`${at}.clientShape does not compile`);
      }
    }
    const out = {host: entry.host, authorize: entry.authorize.map(String), ownClientIds: entry.ownClientIds.slice()};
    if (entry.clientParameter !== undefined) out.clientParameter = entry.clientParameter;
    if (entry.clientShape !== undefined) out.clientShape = entry.clientShape;
    return out;
  });
}

/** `entries` merged into `current` by host: an option's entry replaces the app's entry for the same host. */
function mergeByHost(current, entries) {
  const list = Array.isArray(current) ? current.filter(entry => !entries.some(added => added.host === entry?.host)) : [];
  return [...list, ...entries];
}

/** Core's declarations, then each listed capability's, then each listed extension's (its permissions: the one path). */
function declarationsFor(options) {
  return [declarations('core'), ...options.capabilities.map(declarations), ...options.extensions.map(entry => entry.declaration)];
}

const mergeArray = (current, added) => [...new Set([...(Array.isArray(current) ? current : []), ...added])];

// ---- iOS ------------------------------------------------------------------------------------------------------------

/** Info.plist with the listed capabilities' declarations merged in (see the file comment for the merge rules). */
function applyInfoPlist(plist, rawOptions, context) {
  const options = normalize(rawOptions, context);
  const out = {...plist};
  // The launch link's appearance (AstryxAppearance): the query parameter's name, set exactly when given.
  if (options.appearance.launchLinkParameter) out[APPEARANCE_LAUNCH_LINK_KEY] = options.appearance.launchLinkParameter;
  // The opt-in to the web view's private WebKit hardening switches.
  if (options.capabilities.includes('web') && options.web.privateHardening) out.AstryxWebViewPrivateHardening = true;
  for (const decl of declarationsFor(options)) {
    for (const usage of decl.ios.usageStrings ?? []) {
      const override = options.permissions[usage.option];
      if (typeof override === 'string' && override) out[usage.key] = override;
      else if (typeof out[usage.key] !== 'string' || !out[usage.key]) {
        if (!usage.default) throw new Error(`${PACKAGE}: ${labelOf(decl)} needs ${usage.key}; pass permissions.${usage.option}`);
        out[usage.key] = usage.default;
      }
    }
    if ((decl.ios.backgroundModes ?? []).length) out.UIBackgroundModes = mergeArray(out.UIBackgroundModes, decl.ios.backgroundModes);
  }
  if (options.capabilities.includes('web')) {
    // The key an earlier plugin wrote turns nothing on any more (AstryxOpenURLClaim.h); left in place it logs a fault at
    // every launch, so a prebuild without --clean drops it.
    delete out.AstryxAuthClaimsOpenURL;
    if (options.web.statelessCallbackHosts.length) out.AstryxAuthStatelessCallbackHosts = mergeArray(out.AstryxAuthStatelessCallbackHosts, options.web.statelessCallbackHosts);
    if (options.web.projectCallbackHosts.length) out.AstryxAuthProjectCallbackHosts = mergeByHost(out.AstryxAuthProjectCallbackHosts, options.web.projectCallbackHosts);
  }
  // The callback scheme's URL type. The plugin owns the entry named URL_NAME and sets it exactly — one entry, the current
  // scheme alone — so a scheme that changed between two prebuilds without --clean does not accumulate, and no scheme
  // (the option dropped, or `web` unlisted) removes it. The app's own entries stay; when one of them already carries the
  // scheme, the plugin adds none.
  const scheme = options.capabilities.includes('web') ? options.web.callbackScheme : null;
  if (Array.isArray(out.CFBundleURLTypes) || scheme) {
    const types = (Array.isArray(out.CFBundleURLTypes) ? out.CFBundleURLTypes : []).filter(type => type?.CFBundleURLName !== URL_NAME).map(type => ({...type}));
    const elsewhere = scheme && types.some(type => (type.CFBundleURLSchemes ?? []).includes(scheme));
    if (scheme && !elsewhere) types.push({CFBundleURLName: URL_NAME, CFBundleURLSchemes: [scheme]});
    out.CFBundleURLTypes = types;
  }
  return out;
}

/** Apple's required-reason API categories, in the order a merged manifest lists them (deterministic output). */
const PRIVACY_CATEGORY_ORDER = ['NSPrivacyAccessedAPICategoryFileTimestamp', 'NSPrivacyAccessedAPICategorySystemBootTime', 'NSPrivacyAccessedAPICategoryDiskSpace', 'NSPrivacyAccessedAPICategoryActiveKeyboards', 'NSPrivacyAccessedAPICategoryUserDefaults'];

/**
 * An app's privacy manifest (PrivacyInfo.xcprivacy as plain data) with core's and the listed capabilities' required-reason
 * API declarations merged in (`ios.privacy.accessedApiTypes` of declarations/<capability>.json: the lines each
 * capability's own manifest carries). App Store tooling does not read every manifest inside a static pod, so the app's
 * own manifest carries the platform's lines too (the shell generator calls this; a hand-kept shell copies the README's
 * table). Merge rules, as the other apply* functions: an entry the app already has keeps its reasons and gains the
 * capability's (deduplicated, sorted); a category the app lacks is added; the entries are ordered by category and two
 * entries for one category become one. An entry's `appReasons` (a code the app needs for what it does with a value the
 * capability hands it, e.g. showing storage's `availableBytes`: disk space 85F4.1) is merged when the app sets its
 * `privacy.<option>` to true. `NSPrivacyTracking` is set to false and `NSPrivacyCollectedDataTypes` to `[]` only when
 * absent (the app's own statements stay). Nothing is written for a capability not listed, and an extension declares no
 * privacy lines (its own manifest is its package's). Running it again changes nothing.
 */
function applyPrivacyManifest(manifest, rawOptions, context) {
  const options = normalize(rawOptions, context);
  const out = {...manifest};
  const byCategory = new Map();
  for (const entry of Array.isArray(out.NSPrivacyAccessedAPITypes) ? out.NSPrivacyAccessedAPITypes : []) {
    const category = entry?.NSPrivacyAccessedAPIType;
    if (typeof category !== 'string') throw new Error(`${PACKAGE}: PrivacyInfo.xcprivacy has an NSPrivacyAccessedAPITypes entry without an NSPrivacyAccessedAPIType string`);
    const current = byCategory.get(category) ?? {...entry, NSPrivacyAccessedAPITypeReasons: []};
    current.NSPrivacyAccessedAPITypeReasons = mergeArray(current.NSPrivacyAccessedAPITypeReasons, Array.isArray(entry.NSPrivacyAccessedAPITypeReasons) ? entry.NSPrivacyAccessedAPITypeReasons : []);
    byCategory.set(category, current);
  }
  for (const decl of declarationsFor(options)) {
    for (const {category, reasons, appReasons} of decl.ios?.privacy?.accessedApiTypes ?? []) {
      const current = byCategory.get(category) ?? {NSPrivacyAccessedAPIType: category, NSPrivacyAccessedAPITypeReasons: []};
      // The platform's own codes always; an app's code (`appReasons`) when its `privacy.<option>` is true.
      current.NSPrivacyAccessedAPITypeReasons = mergeArray(current.NSPrivacyAccessedAPITypeReasons, [...reasons, ...(appReasons ?? []).filter(appReason => options.privacy[appReason.option] === true).map(appReason => appReason.reason)]);
      byCategory.set(category, current);
    }
  }
  const rank = category => { const index = PRIVACY_CATEGORY_ORDER.indexOf(category); return index === -1 ? PRIVACY_CATEGORY_ORDER.length : index; };
  out.NSPrivacyAccessedAPITypes = [...byCategory.values()]
    .map(entry => ({...entry, NSPrivacyAccessedAPITypeReasons: [...entry.NSPrivacyAccessedAPITypeReasons].sort()}))
    .sort((a, b) => rank(a.NSPrivacyAccessedAPIType) - rank(b.NSPrivacyAccessedAPIType) || (a.NSPrivacyAccessedAPIType < b.NSPrivacyAccessedAPIType ? -1 : a.NSPrivacyAccessedAPIType > b.NSPrivacyAccessedAPIType ? 1 : 0));
  if (out.NSPrivacyTracking === undefined) out.NSPrivacyTracking = false;
  if (out.NSPrivacyCollectedDataTypes === undefined) out.NSPrivacyCollectedDataTypes = [];
  return out;
}

/** A Podfile line without its comment (`#` starts one unless it opens an interpolation, `#{`). */
const rubyCode = line => line.replace(/#(?!\{).*$/, '');

/**
 * The Podfile's live `use_native_modules!` calls, as [first line, last line] index pairs: a commented-out call does not
 * count, and a call whose arguments run over several lines ends where its parentheses close (the helper call goes after
 * that line, never inside the argument list). A call whose parenthesis never closes fails by name.
 */
function nativeModulesCalls(lines) {
  const calls = [];
  for (let start = 0; start < lines.length; start++) {
    const code = rubyCode(lines[start]);
    const at = code.indexOf('use_native_modules!');
    if (at < 0) continue;
    let depth = 0;
    let end = start;
    let rest = code.slice(at);
    for (;;) {
      for (const char of rest) depth += char === '(' ? 1 : char === ')' ? -1 : 0;
      if (depth <= 0) break;
      end += 1;
      if (end >= lines.length) throw new Error(`${PACKAGE}: the Podfile's use_native_modules! call on line ${start + 1} opens a parenthesis that never closes; close it, or add ${PODFILE_HELPER}(%w[…]) after the call by hand`);
      rest = rubyCode(lines[end]);
    }
    calls.push([start, end]);
    start = end;
  }
  return calls;
}

/**
 * The Podfile with the helper call for the listed capabilities after each live `use_native_modules!` call (every target
 * that autolinks the pod opts its capabilities in), replacing the plugin's earlier lines, and the helper's require at the
 * top. A Podfile whose only `use_native_modules!` is commented out, or that has none, fails by name.
 */
const realPath = file => {
  try {
    return fs.realpathSync(file);
  } catch {
    return null;
  }
};

/**
 * The name the app resolves this package by: the first of the open name, this package's own package.json name and the
 * app's package.json dependencies whose `node_modules/<name>` (from the app root upward: hoisted, a workspace's, or
 * pnpm's symlink) is the folder this plugin was loaded from. null when none is (a copy outside the app's node_modules).
 */
function installedName(projectRoot) {
  const own = realPath(PACKAGE_ROOT);
  const names = new Set([PACKAGE]);
  try {
    names.add(JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')).name);
  } catch {
    // no manifest: the other names
  }
  try {
    const app = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
    for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) for (const name of Object.keys(app[field] ?? {})) names.add(name);
  } catch {
    // no app manifest: this package's names only
  }
  for (const name of [...names].filter(name => typeof name === 'string' && name)) {
    for (let dir = path.resolve(projectRoot); ; dir = path.dirname(dir)) {
      const candidate = path.join(dir, 'node_modules', ...name.split('/'));
      if (fs.existsSync(path.join(candidate, 'package.json')) && realPath(candidate) === own) return name;
      if (path.dirname(dir) === dir) break;
    }
  }
  return null;
}

/**
 * The Podfile line that loads the helper (platform/scripts/podfile/astryx_platform.rb). Without a project root (the pure
 * calls): Node resolves the open name, as before. With one: Node resolves the name this package is installed under in
 * the app (the open name, a registry's `<scope>/astryx-react-native`, an npm alias), so a registry install needs no alias; a
 * package folder no installed name reaches is named by its path relative to the Podfile (`context.podfileDir`, else
 * <projectRoot>/ios).
 */
function podfileRequireLine(context = {}) {
  const tail = `'platform', 'scripts', 'podfile', 'astryx_platform') ${PODFILE_MARK}`;
  const name = context.projectRoot ? installedName(context.projectRoot) : PACKAGE;
  if (name) return `require File.join(File.dirname(\`node --print "require.resolve('${name}/package.json')"\`), ${tail}`;
  const podfileDir = context.podfileDir ?? path.join(context.projectRoot, 'ios');
  const relative = path.relative(realPath(podfileDir) ?? path.resolve(podfileDir), realPath(PACKAGE_ROOT) ?? PACKAGE_ROOT).split(path.sep).join('/');
  return `require File.join(__dir__, ${JSON.stringify(relative || '.').replace(/"/g, "'")}, ${tail}`;
}

function applyPodfile(text, rawOptions, context) {
  const options = normalize(rawOptions, context);
  const lines = text.split('\n').filter(line => !line.includes(PODFILE_MARK) && !line.includes(LEGACY_PODFILE_MARK));
  const requireLine = podfileRequireLine(context);
  const calls = nativeModulesCalls(lines);
  if (!calls.length) throw new Error(`${PACKAGE}: the Podfile has no use_native_modules! call to follow (a commented-out call does not count): the capabilities are linked right after it`);
  // `prebuilt_core: true` only when the app opted in to the prebuilt core (the helper's default is the source build), so
  // a Podfile written before the option existed reads the same.
  const core = options.ios.prebuiltCore ? ', prebuilt_core: true' : '';
  // `hermes: :stock` only when the app opted out of the tuned Release engine (the helper's default is `:tuned`), so a
  // Podfile written before the option existed reads the same.
  const hermes = options.ios.hermes === 'stock' ? ', hermes: :stock' : '';
  for (const [start, end] of calls.reverse()) {
    const indent = /^\s*/.exec(lines[start])[0];
    lines.splice(end + 1, 0, `${indent}${PODFILE_HELPER}(%w[${options.linked.join(' ')}]${core}${hermes}) ${PODFILE_MARK}`);
  }
  // The helper's require goes before the Podfile's first ENV default, `platform`, `prepare_react_native_project!` or
  // `target`: loading it records the developer's RCT_USE_PREBUILT_RNCORE (see scripts/podfile/astryx_platform.rb), which
  // must happen before a template's line `ENV['RCT_USE_PREBUILT_RNCORE'] ||= …` sets React Native's default, so the
  // helper can tell the developer's value from the template's default; the helper call itself runs inside the target, before
  // `use_react_native!` reads the variable, and sets the source build (the default) or the prebuilt core (the opt-in).
  const first = lines.findIndex(line => /^ENV\[|^\s*(platform\b|prepare_react_native_project!|target\b)/.test(line));
  lines.splice(first < 0 ? 0 : first, 0, requireLine);
  return lines.join('\n');
}

// ---- Android --------------------------------------------------------------------------------------------------------

/** gradle.properties entries (the config-plugin [{type, key, value}] shape) with `astryxCapabilities` set. */
function applyGradleProperties(entries, rawOptions, context) {
  const options = normalize(rawOptions, context);
  // canary.1's property name (astryxPlatformCapabilities, renamed with the one package) goes too: one list, the plugin's.
  const rest = entries.filter(entry => !(entry.type === 'property' && (entry.key === GRADLE_PROPERTY || entry.key === 'astryxPlatformCapabilities')));
  return [...rest, {type: 'property', key: GRADLE_PROPERTY, value: options.linked.join(',')}];
}

const attr = (node, name) => node?.$?.[name];
const named = (list, name) => (list ?? []).find(node => attr(node, 'android:name') === name);

/**
 * The AndroidManifest (the config-plugin xml2js shape: {manifest: {$, 'uses-permission': [...], application: [{...}]}}) with the
 * listed capabilities' declarations merged in.
 */
function applyAndroidManifest(manifestRoot, rawOptions, context) {
  const options = normalize(rawOptions, context);
  const root = JSON.parse(JSON.stringify(manifestRoot));
  const manifest = root.manifest;
  manifest.$ = {...manifest.$};
  if (!manifest.$['xmlns:tools']) manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
  manifest['uses-permission'] = manifest['uses-permission'] ?? [];
  const application = (manifest.application = manifest.application ?? [{$: {}}])[0];
  application.$ = application.$ ?? {};
  const decls = declarationsFor(options);
  for (const decl of decls) {
    for (const permission of decl.android.permissions ?? []) {
      // Declared already, either way (`uses-permission`, or `uses-permission-sdk-23`): the app's stays.
      if (named(manifest['uses-permission'], permission.name) || named(manifest['uses-permission-sdk-23'], permission.name)) continue;
      const node = {$: {'android:name': permission.name}};
      if (permission.maxSdkVersion) node.$['android:maxSdkVersion'] = String(permission.maxSdkVersion);
      manifest['uses-permission'].push(node);
    }
  }
  // The main activity's configChanges, merged into the app's: the declarations' and, with `android.fontScaleInPlace`,
  // `fontScale` (the app then relayouts on a font-scale change itself instead of Android recreating the activity: only
  // an app whose activity does that, such as the doc app's FontScaleRefresh, sets the option).
  const changes = [...decls.flatMap(decl => decl.android.mainActivityConfigChanges ?? []), ...(options.android.fontScaleInPlace ? ['fontScale'] : [])];
  const main = (application.activity ?? []).find(activity => /\.MainActivity$/.test(attr(activity, 'android:name') ?? ''));
  if (main && changes.length) {
    const current = (attr(main, 'android:configChanges') ?? '').split('|').filter(Boolean);
    main.$['android:configChanges'] = [...new Set([...current, ...changes])].join('|');
  }
  // The web capability: the sign-in redirect activity, exported with a filter limited to the callback hosts. Merged, not
  // replaced: the plugin owns the activity's attributes it sets, its intent filters and its meta-data names below; any
  // other child the app put there stays.
  if (options.capabilities.includes('web') && options.web.callbackScheme) {
    application.activity = application.activity ?? [];
    let activity = application.activity.find(node => attr(node, 'android:name') === REDIRECT_ACTIVITY);
    if (!activity) {
      activity = {$: {'android:name': REDIRECT_ACTIVITY}};
      application.activity.push(activity);
    }
    activity.$ = {...activity.$, 'android:exported': 'true', 'tools:replace': 'android:exported'};
    activity['intent-filter'] = [
      {
        action: [{$: {'android:name': 'android.intent.action.VIEW'}}],
        category: [{$: {'android:name': 'android.intent.category.DEFAULT'}}, {$: {'android:name': 'android.intent.category.BROWSABLE'}}],
        data: options.web.callbackHosts.map((host, index) => ({$: index === 0 ? {'android:scheme': options.web.callbackScheme, 'android:host': host} : {'android:host': host}})),
      },
    ];
    const meta = (activity['meta-data'] ?? []).map(node => ({...node, $: {...node.$}}));
    const setMeta = (name, value) => {
      const node = meta.find(entry => attr(entry, 'android:name') === name);
      if (node) node.$['android:value'] = value;
      else meta.push({$: {'android:name': name, 'android:value': value}});
    };
    setMeta('org.astryx.platform.auth.callbackScheme', options.web.callbackScheme);
    if (options.web.statelessCallbackHosts.length) {
      const current = meta.find(entry => attr(entry, 'android:name') === STATELESS_META)?.$['android:value'];
      setMeta(STATELESS_META, mergeArray(String(current ?? '').split(',').map(host => host.trim()).filter(Boolean), options.web.statelessCallbackHosts).join(','));
    }
    if (options.web.projectCallbackHosts.length) {
      const current = meta.find(entry => attr(entry, 'android:name') === PROJECT_META)?.$['android:value'];
      let parsed = [];
      try {
        parsed = JSON.parse(String(current ?? '[]'));
      } catch {
        parsed = []; // a placeholder the app's build fills: the option replaces it
      }
      setMeta(PROJECT_META, JSON.stringify(mergeByHost(parsed, options.web.projectCallbackHosts)));
    }
    activity['meta-data'] = meta;
  }
  // The Preview capability: cleartext to development servers (the plain-http rule narrows it in code).
  if (decls.some(decl => decl.android.cleartextNetworkConfig) && !attr(application, 'android:networkSecurityConfig')) {
    application.$['android:networkSecurityConfig'] = `@xml/${NETWORK_CONFIG}`;
  }
  // The install hooks' opt-outs: `<application>` meta-data the plugin sets exactly when the option is given (`false` →
  // `disabled`, `true` → `on`, what the initializers read) and leaves alone otherwise, so an app's own entry stays.
  // `imagePipeline` wins over the deprecated `previewImagePipeline`, which for one minor writes both the core key (what
  // the runtime reads now) and the old Preview key (what an older platform in the same app tree read).
  const imagePipeline = options.android.imagePipeline ?? (options.capabilities.includes('preview') ? options.android.previewImagePipeline : null);
  const hooks = [[CLEARTEXT_POLICY_META, options.android.cleartextPolicy], [IMAGE_PIPELINE_META, imagePipeline], [PREVIEW_IMAGE_PIPELINE_META, options.capabilities.includes('preview') ? options.android.previewImagePipeline : null]];
  for (const [name, enabled] of hooks) {
    if (enabled === null) continue;
    const value = enabled ? 'on' : 'disabled';
    application['meta-data'] = (application['meta-data'] ?? []).map(node => ({...node, $: {...node.$}}));
    const node = named(application['meta-data'], name);
    if (node) node.$['android:value'] = value;
    else application['meta-data'].push({$: {'android:name': name, 'android:value': value}});
  }
  // The launch link's appearance (AstryxAppearance): the query parameter's name, set exactly when given.
  if (options.appearance.launchLinkParameter) {
    application['meta-data'] = (application['meta-data'] ?? []).map(node => ({...node, $: {...node.$}}));
    const node = named(application['meta-data'], APPEARANCE_LAUNCH_LINK_META);
    if (node) node.$['android:value'] = options.appearance.launchLinkParameter;
    else application['meta-data'].push({$: {'android:name': APPEARANCE_LAUNCH_LINK_META, 'android:value': options.appearance.launchLinkParameter}});
  }
  return root;
}

/**
 * Problems the plugin does not fix (the app owns them): a MainActivity filter on the callback scheme with no host — it
 * matches every sign-in callback, so Android offers a chooser and the main entry routes the callback into Linking.
 */
function androidWarnings(manifestRoot, rawOptions, context) {
  const options = normalize(rawOptions, context);
  const scheme = options.web.callbackScheme;
  if (!options.capabilities.includes('web') || !scheme) return [];
  const activities = manifestRoot.manifest.application?.[0]?.activity ?? [];
  return activities
    .filter(activity => attr(activity, 'android:name') !== REDIRECT_ACTIVITY)
    .filter(activity => (activity['intent-filter'] ?? []).some(filter => {
      const data = (filter.data ?? []).map(node => node.$ ?? {});
      return data.some(entry => entry['android:scheme'] === scheme) && !data.some(entry => entry['android:host']);
    }))
    .map(activity => `${attr(activity, 'android:name')} has an intent filter on the callback scheme "${scheme}" with no host: it also matches sign-in callbacks (a chooser; the callback reaches Linking). Use a dedicated callback scheme (web.callbackScheme), or host-limited android.intentFilters instead of the app's own scheme.`);
}

/**
 * One notice per listed extension and platform naming the permissions its declaration carries — what the plugin writes
 * for it unless the app has its own value — so a permission arriving from an extension is visible at prebuild
 * (`[{platform: 'ios' | 'android', text}]`; an extension declaring none on a platform says so).
 */
function extensionNotices(rawOptions, context) {
  const options = normalize(rawOptions, context);
  return options.extensions.flatMap(({spec, name, declaration}) => {
    const usage = (declaration.ios.usageStrings ?? []).map(entry => `${entry.key} (permissions.${entry.option}${entry.default ? '' : ', no default: required'})`);
    const permissions = (declaration.android.permissions ?? []).map(entry => `${entry.name}${entry.maxSdkVersion ? ` (maxSdkVersion ${entry.maxSdkVersion})` : ''}`);
    const who = `extension "${name}" (${spec})`;
    return [
      {platform: 'ios', text: usage.length ? `${who} declares Info.plist ${usage.join(', ')}: written unless the app has its own value` : `${who} declares no Info.plist usage string`},
      {platform: 'android', text: permissions.length ? `${who} declares uses-permission ${permissions.join(', ')}: added unless the app declares it` : `${who} declares no uses-permission`},
    ];
  });
}

const NETWORK_CONFIG_XML = `<?xml version="1.0" encoding="utf-8"?>
<!-- Written by @astryxdesign/react-native's config plugin for the Preview capability: cleartext is
     permitted because Android's network security config cannot name the local network (a development server on the
     LAN); the package's plain-http rule (AstryxCleartextPolicy) narrows it in code to this device and the local network. -->
<network-security-config>
  <base-config cleartextTrafficPermitted="true">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
</network-security-config>
`;

// ---- For host adapters -----------------------------------------------------------------------------------------------

/**
 * The plugin's options from the app's package.json `astryx` block (the keys beside `shell`, `preview` and `stage`: the
 * same options the shell generator hands the plugin), for an app.json entry that gives none. null without a block.
 */
function packageOptions(projectRoot) {
  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
  } catch {
    return null;
  }
  if (!pkg?.astryx || typeof pkg.astryx !== 'object' || Array.isArray(pkg.astryx)) return null;
  const {shell, preview, stage, ...options} = pkg.astryx;
  return Object.keys(options).length ? options : null;
}

// Plain functions and data, no config plugin: a host adapter wires them into its framework's prebuild (through the
// internal seam `./internal/config-plugin`), and the shell generator and the CLI call them on the files they write.
module.exports.applyInfoPlist = applyInfoPlist;
module.exports.applyPrivacyManifest = applyPrivacyManifest;
module.exports.applyPodfile = applyPodfile;
module.exports.installedName = installedName;
module.exports.applyGradleProperties = applyGradleProperties;
module.exports.applyAndroidManifest = applyAndroidManifest;
module.exports.normalize = normalize;
module.exports.packageOptions = packageOptions;
module.exports.androidWarnings = androidWarnings;
module.exports.extensionNotices = extensionNotices;
module.exports.CAPABILITIES = CAPABILITIES;
module.exports.CAPABILITY_LISTING = CAPABILITY_LISTING;
module.exports.PODFILE_MARK = PODFILE_MARK;
module.exports.NETWORK_CONFIG = NETWORK_CONFIG;
module.exports.NETWORK_CONFIG_XML = NETWORK_CONFIG_XML;
module.exports.declarations = declarations;
module.exports.PACKAGE = PACKAGE;
