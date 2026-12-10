// Copyright (c) Meta Platforms, Inc. and affiliates.

// Exploration-only. The Expo config plugin of @astryxdesign/react-native (opt-in native capabilities; design note
// opt-in-capabilities-248.md §2 and §7), the library's Expo support as its own package. In app.json / app.config:
//
//   ["@astryxdesign/react-native-expo", {
//     "capabilities": ["camera", "pdf"],
//     "permissions": {"camera": "Scan documents into your library"},
//     "privacy": {"displaysAvailableBytes": true},
//     "web": {"callbackScheme": "myapp", "callbackHosts": ["oauth"], "statelessCallbackHosts": ["cert"]},
//     "android": {"fontScaleInPlace": false, "cleartextPolicy": true, "imagePipeline": true},
//     "ios": {"prebuiltCore": false, "hermes": "tuned"},
//     "extensions": ["@acme/astryx-ext-barometer", "./extensions/thermo"]
//   }]
//
// The options are the library's (its platform/plugin/options.schema.json and declarations/), the same ones the library's
// shell generator reads from package.json `astryx`. At `expo prebuild` the plugin (1) opts the listed capabilities' native
// code in — the Podfile helper call (CocoaPods) or the capability products on the app target (a project React Native
// integrated with Swift Package Manager, `npx react-native spm`: its `.spm-injected.json` marker inside the .xcodeproj)
// and the Gradle property `astryxCapabilities`; (2) writes the host declarations they need: iOS usage strings,
// background modes, the web capability's keys and callback URL type, the required-reason API lines into Expo's privacy
// manifest; Android `uses-permission`, the sign-in redirect activity's host-limited intent filter, the main activity's
// `configChanges`, the Preview capability's cleartext network config; (3) fails when a listed capability needs a purpose
// string that has neither a default nor an override; (4) writes nothing for capabilities not listed. It merges and never
// replaces, and running it again changes nothing. Every write is one of the library's pure functions (its
// platform/plugin/index.js, reached through its internal `internal/config-plugin` seam: core.js finds the installed library and checks
// its seam revision): this file only wires them into Expo's mods.
//
// An entry with no options (the bare package name, or `{}`) reads them from the app's package.json `astryx` block — the
// keys beside `shell`, the options the shell generator hands the plugin — so an app keeps one declaration; options given
// in app.json are used as given.
//
// With an `astryx.shell` block in the app's package.json, the plugin also owns it under Expo — the identity Expo's config
// leaves unset, the display name, app icon, fonts, Info.plist keys and entitlements, privacy manifest, resource folders,
// backup and HTTP cache settings, launch faces, link schemes, the Android manifest entries and the generated pre-entry —
// merging, never replacing, with an explicit value in the app's Expo config winning: shell.js, no option.
//
// The app lifecycle: the plugin writes the library's neutral app-lifecycle calls (AstryxAppLifecycle: the launch steps,
// the launch-argument module selection, the root view controller) into Expo's iOS AppDelegate (appDelegate.js), the same
// calls any app shell the platform did not write makes. With the web capability it also writes the sign-in's URL claim
// into Expo's SceneDelegate and AppDelegate (openURL.js): the library changes no method at run time, so the app's own
// delegates make that call. Android needs no edit: the library attaches its app-lifecycle
// callbacks itself from its process-start initializer. This package has no native code of its own.
//
// `expo/config-plugins` is resolved from the app (`expo` is a peer dependency).
'use strict';

const fs = require('fs');
const path = require('path');
const {library, OWN_NAME} = require('./core');
const {applyAppDelegate} = require('./appDelegate');
const {applySceneDelegate, applyAppDelegateOpenURL} = require('./openURL');
const {applyPodfileProperties} = require('./podfileProperties');

/**
 * `expo/config-plugins` from the app (the project root), else `@expo/config-plugins` from it; only then the same from the
 * working directory. The app's own copy wins over one the working directory happens to resolve (a monorepo's root).
 */
function configPlugins(projectRoot) {
  const roots = [...new Set([projectRoot ?? process.cwd(), process.cwd()])];
  for (const root of roots) {
    for (const name of ['expo/config-plugins', '@expo/config-plugins']) {
      try {
        return require(require.resolve(name, {paths: [root]}));
      } catch {
        // next
      }
    }
  }
  throw new Error(`${OWN_NAME}: the config plugin needs expo/config-plugins in the app`);
}

function withAstryxExpo(config, options) {
  // Where `extensions` entries resolve from: the app (Expo's project root), else the working directory.
  const context = {projectRoot: config?._internal?.projectRoot ?? process.cwd()};
  // The installed library of the same version (core.js): its pure functions do the writing, as its shell generator's do.
  const host = library(context.projectRoot);
  const {normalize, declarations, applyInfoPlist, applyPrivacyManifest, applyPodfile, applyGradleProperties, applyAndroidManifest, androidWarnings, extensionNotices, packageOptions, NETWORK_CONFIG, NETWORK_CONFIG_XML} = host.plugin;
  // An app.json entry with no options (the bare plugin name, or `{}`) reads them from package.json `astryx`, so an app
  // keeps one declaration; options given in app.json are used as given.
  if (options == null || (typeof options === 'object' && !Array.isArray(options) && !Object.keys(options).length)) options = packageOptions(context.projectRoot) ?? options;
  const checked = normalize(options, context); // fail early on an unknown capability or an invalid extension
  const plugins = configPlugins(context.projectRoot);
  const {withInfoPlist, withAndroidManifest, withGradleProperties, withDangerousMod, WarningAggregator} = plugins;
  // What the app should read at prebuild, for both platforms: options the listing makes dead (`warnings`), an internal
  // capability (declarations' `internal`: the project host) listed by an app it is not meant for, and a reserved
  // capability (accepted, nothing linked or declared). Expo's WarningAggregator is per platform (`addWarningIOS` /
  // `addWarningAndroid`; it has no platform-less call), and Expo evaluates the config several times before the mods,
  // so each list is added inside a mod of its platform — once per prebuild, and under `--platform ios` or `android` alone.
  const appIds = [config?.ios?.bundleIdentifier, config?.android?.package].filter(Boolean);
  const notices = [
    ...checked.warnings,
    ...checked.capabilities.flatMap(cap => {
      const internal = declarations(cap).internal;
      return internal && !appIds.some(id => internal.apps.includes(id)) ? [`the ${cap} capability is internal (${internal.note}) and is listed by ${appIds.join(' / ') || 'an app without a bundle identifier'}`] : [];
    }),
    ...checked.capabilities.filter(name => !checked.linked.includes(name)).map(name => `capability "${name}" is reserved for a later release: accepted, nothing linked or declared`),
  ];
  // The app's `astryx.shell` block (package.json), when it has one: the platform's part of it, which the generated shell
  // would carry and Expo's template does not (shell.js), with the profiles ASTRYX_SHELL_PROFILE names applied (the
  // generator's rule; an unknown one fails here). Read once here; nothing without the block.
  const takeover = require('./shell');
  const shell = takeover.readShell(context.projectRoot, checked.capabilities);
  // What the app's own Expo config asks for in Info.plist and entitlements, read now: once the mods run, Expo writes each
  // mod's result back into config.ios.infoPlist / entitlements, so inside a mod the template's defaults look like the
  // app's choices.
  const appInfoPlist = {...(config?.ios?.infoPlist ?? {})};
  const appEntitlements = {...(config?.ios?.entitlements ?? {})};
  if (shell) {
    // Decided from the app's own config before anything is filled in (an icon, expo-font's files, locales).
    shell.own = takeover.shellOwnership(shell, config);
    config = takeover.applyShellConfig(config, shell, {privacy: manifest => applyPrivacyManifest(manifest, options, context)});
  }
  config = withInfoPlist(config, next => {
    next.modResults = applyInfoPlist(next.modResults, options, context);
    if (shell) next.modResults = takeover.applyShellInfoPlist(next.modResults, shell, appInfoPlist);
    for (const notice of notices) WarningAggregator?.addWarningIOS?.(OWN_NAME, notice);
    return next;
  });
  if (shell) {
    config = plugins.withXcodeProject(config, next => {
      takeover.applyShellXcodeProject(next.modResults, shell, {projectName: next.modRequest.projectName});
      return next;
    });
    if (Object.keys(shell.ios.entitlements ?? {}).length) {
      config = plugins.withEntitlementsPlist(config, next => {
        next.modResults = takeover.applyShellEntitlements(next.modResults, shell, appEntitlements);
        return next;
      });
    }
    if (shell.own.displayName) {
      config = plugins.withStringsXml(config, next => {
        next.modResults = takeover.applyShellStrings(next.modResults, shell);
        return next;
      });
    }
    // The icon sets, InfoPlist.xcstrings and the pre-entry: after Expo's own icon step (its mods were added after this
    // plugin's, so they run first), replacing its placeholder set.
    config = withDangerousMod(config, [
      'ios',
      async next => {
        takeover.writeShellIosFiles(next.modRequest.platformProjectRoot, next.modRequest.projectName, shell);
        await takeover.writeShellEntry(next.modRequest.projectRoot, shell.applied);
        return next;
      },
    ]);
    config = plugins.withAppBuildGradle(config, next => {
      if (next.modResults.language === 'groovy') next.modResults.contents = takeover.applyShellAppBuildGradle(next.modResults.contents, shell);
      else if (takeover.shellNoCompress(shell).length) WarningAggregator?.addWarningAndroid?.(OWN_NAME, 'app/build.gradle is not Groovy: add the shell resources\' androidResources.noCompress list by hand');
      return next;
    });
    config = withDangerousMod(config, [
      'android',
      async next => {
        takeover.writeShellAndroidFiles(next.modRequest.platformProjectRoot, shell);
        await takeover.writeShellEntry(next.modRequest.projectRoot, shell.applied);
        return next;
      },
    ]);
  }
  // Podfile.properties.json (podfileProperties.js): Expo's precompiled modules off while the core builds from source
  // (the library's default), unless the app set the property itself.
  if (plugins.withPodfileProperties) {
    config = plugins.withPodfileProperties(config, next => {
      next.modResults = applyPodfileProperties(next.modResults, checked);
      return next;
    });
  }
  // The library's app-lifecycle calls in Expo's AppDelegate (appDelegate.js): every app, whatever it lists.
  // With the web capability (and web.claimsOpenURL not false, deprecated), the sign-in's URL claim in its open-URL
  // method (openURL.js), after the lifecycle calls so the module import is written once.
  const claimsOpenURL = checked.capabilities.includes('web') && checked.web.claimsOpenURL;
  config = plugins.withAppDelegate(config, next => {
    const result = applyAppDelegate(next.modResults.contents, next.modResults.language);
    next.modResults.contents = result.contents;
    for (const warning of result.warnings) WarningAggregator?.addWarningIOS?.(OWN_NAME, warning);
    if (claimsOpenURL) {
      const claim = applyAppDelegateOpenURL(next.modResults.contents, next.modResults.language);
      next.modResults.contents = claim.contents;
      for (const warning of claim.warnings) WarningAggregator?.addWarningIOS?.(OWN_NAME, warning);
    }
    return next;
  });
  if (claimsOpenURL) {
    // Expo's SceneDelegate.swift beside AppDelegate.swift (SDK 58's template; config-plugins has no mod for it): the claim
    // in scene(_:openURLContexts:), the path every warm link takes under the scene life cycle.
    config = withDangerousMod(config, [
      'ios',
      async next => {
        const file = path.join(next.modRequest.platformProjectRoot, next.modRequest.projectName, 'SceneDelegate.swift');
        if (!fs.existsSync(file)) {
          WarningAggregator?.addWarningIOS?.(OWN_NAME, `no ${path.relative(next.modRequest.projectRoot, file)}: under the scene life cycle hand on only AstryxOpenURLUnclaimedContexts(URLContexts) in the app's scene delegate, or the sign-in callback also reaches Linking`);
          return next;
        }
        const result = applySceneDelegate(fs.readFileSync(file, 'utf8'));
        fs.writeFileSync(file, result.contents);
        for (const warning of result.warnings) WarningAggregator?.addWarningIOS?.(OWN_NAME, warning);
        return next;
      },
    ]);
  }
  config = withDangerousMod(config, [
    'ios',
    async next => {
      // The iOS project's package manager: Swift Package Manager where React Native integrated it (the marker inside
      // the .xcodeproj; the capabilities become products on the app target), else CocoaPods (the Podfile helper call).
      const ios = next.modRequest.platformProjectRoot;
      const swiftpm = host.swiftpm; // loaded here, not at load: the plain mods need none of it
      if (swiftpm.isSwiftPackageProject(ios)) {
        swiftpm.linkCapabilities(ios, checked.linked, {projectRoot: next.modRequest.projectRoot});
        return next;
      }
      const podfile = path.join(ios, 'Podfile');
      if (!fs.existsSync(podfile)) throw new Error(`${OWN_NAME}: ${ios} has neither a Podfile nor React Native's ${swiftpm.SPM_MARKER} (run \`npx react-native spm\` for Swift Package Manager): nowhere to link the capabilities`);
      fs.writeFileSync(podfile, applyPodfile(fs.readFileSync(podfile, 'utf8'), options, {...context, podfileDir: ios}));
      return next;
    },
  ]);
  config = withGradleProperties(config, next => {
    next.modResults = applyGradleProperties(next.modResults, options, context);
    return next;
  });
  config = withAndroidManifest(config, next => {
    next.modResults = applyAndroidManifest(next.modResults, options, context);
    if (shell) next.modResults = takeover.applyShellAndroidManifest(next.modResults, shell);
    for (const notice of notices) WarningAggregator?.addWarningAndroid?.(OWN_NAME, notice);
    for (const warning of androidWarnings(next.modResults, options, context)) WarningAggregator?.addWarningAndroid?.(OWN_NAME, warning);
    // Inside the mod, so it prints once per prebuild (Expo evaluates the config itself several times).
    const schemes = [next.scheme, next.android?.scheme].flat().filter(Boolean);
    if (checked.capabilities.includes('web') && checked.web.callbackScheme && schemes.includes(checked.web.callbackScheme)) {
      WarningAggregator?.addWarningAndroid?.(OWN_NAME, `expo.scheme "${checked.web.callbackScheme}" equals web.callbackScheme: Expo puts a host-less filter for it on MainActivity, which also matches sign-in callbacks. Use a dedicated callback scheme.`);
    }
    if (checked.capabilities.includes('web') && !checked.web.callbackScheme) {
      WarningAggregator?.addWarningAndroid?.(OWN_NAME, 'the web capability is listed without web.callbackScheme: no sign-in redirect filter or URL type is written, so web sign-in cannot return to the app');
    }
    // Each listed extension's permissions, named once, so a key arriving from an extension is visible at prebuild.
    for (const notice of extensionNotices(options, context)) {
      if (notice.platform === 'ios') WarningAggregator?.addWarningIOS?.(OWN_NAME, notice.text);
      else WarningAggregator?.addWarningAndroid?.(OWN_NAME, notice.text);
    }
    return next;
  });
  if (checked.capabilities.includes('preview')) {
    config = withDangerousMod(config, [
      'android',
      async next => {
        const dir = path.join(next.modRequest.platformProjectRoot, 'app/src/main/res/xml');
        fs.mkdirSync(dir, {recursive: true});
        const file = path.join(dir, `${NETWORK_CONFIG}.xml`);
        if (!fs.existsSync(file)) fs.writeFileSync(file, NETWORK_CONFIG_XML);
        return next;
      },
    ]);
  }
  return config;
}

/** The library's pure functions, handed on (typed in index.d.ts): from the installed library of this version. */
const LIBRARY_EXPORTS = ['normalize', 'applyInfoPlist', 'applyPrivacyManifest', 'applyPodfile', 'installedName', 'applyGradleProperties', 'applyAndroidManifest', 'androidWarnings', 'extensionNotices', 'CAPABILITIES'];

module.exports = withAstryxExpo;
module.exports.withAstryxExpo = withAstryxExpo;
module.exports.withAstryxPlatform = withAstryxExpo;
for (const name of LIBRARY_EXPORTS) {
  Object.defineProperty(module.exports, name, {enumerable: true, get: () => library().plugin[name]});
}
