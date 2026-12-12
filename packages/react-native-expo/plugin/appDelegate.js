// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The app-lifecycle calls the plugin writes into Expo's iOS AppDelegate at prebuild: the
// library's neutral entry, AstryxAppLifecycle (its platform/ios/app/AstryxAppLifecycle.h, a public header of the
// AstryxPlatform pod), the same three calls any app shell the platform did not write makes:
//
// 1. `AstryxAppLifecycle.applicationWillLaunch()`, first thing in `application(_:didFinishLaunchingWithOptions:)`: the
//    launch steps (font warm-up, the saved appearance on every window before its first frame, the status bar settle, the
//    navigation warm-up), installed before Expo's scene delegate creates the window and starts React Native.
// 2. `reactNativeFactoryModuleName` on the AppDelegate (ExpoReactNativeFactoryProvider's module name, which Expo's scene
//    delegate starts React Native with): `AstryxAppLifecycle.launchModule(orDefault: "main")`, the listed module a launch
//    argument picks in a test build, else `main`.
// 3. `createRootViewController()` on the React Native factory delegate (`ReactNativeDelegate`):
//    `AstryxAppLifecycle.rootViewController() ?? super.createRootViewController()`, the library's root view controller
//    (status bar, home indicator and vertical bar forwarding) when Info.plist asks for view-controller-based status bar
//    appearance, else Expo's own.
//
// Android needs no edit: the library attaches its app-lifecycle callbacks itself (its process-start initializer).
//
// Each edit is marked and written once: running prebuild again changes nothing. A member the app already declares (its
// own `reactNativeFactoryModuleName` or `createRootViewController`) is left as it is, with a warning naming the call to
// add by hand; so is an AppDelegate that is not Swift. Pure: text in, text out, warnings collected (appDelegate.test.cjs).
'use strict';

const MARK = '// @astryx app lifecycle';

/** The line index of the first `{` that opens the body of the declaration matching `head`, or -1. */
function bodyOpen(lines, head) {
  const start = lines.findIndex(line => head.test(line));
  if (start < 0) return -1;
  for (let i = start; i < lines.length && i < start + 8; i++) if (lines[i].includes('{')) return i;
  return -1;
}

/** The indent the first non-empty line after `index` uses, else `fallback`. */
function indentAfter(lines, index, fallback) {
  for (let i = index + 1; i < lines.length; i++) {
    if (lines[i].trim()) return /^\s*/.exec(lines[i])[0] || fallback;
  }
  return fallback;
}

/** The body of the class `name` (its lines between the opening and closing brace), by brace count from its opening line. */
function classBody(lines, name) {
  const open = bodyOpen(lines, new RegExp(`^\\s*(?:@\\w+\\s+)*(?:(?:public|internal|open|final)\\s+)*class\\s+${name}\\b`));
  if (open < 0) return null;
  let depth = 0;
  for (let i = open; i < lines.length; i++) {
    for (const ch of lines[i]) {
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
    }
    if (depth === 0) return {open, close: i};
  }
  return null;
}

/**
 * Expo's AppDelegate.swift with the three calls (see the file comment). Returns {contents, warnings}; `language` is the
 * mod's (`swift`, `objc`, `objcpp`).
 */
function applyAppDelegate(contents, language = 'swift') {
  const warnings = [];
  const byHand = 'add AstryxAppLifecycle.applicationWillLaunch() at the start of didFinishLaunching, launchModule(orDefault:) for the module name and rootViewController() for the root view controller (the library\'s platform README, "App lifecycle")';
  if (language !== 'swift') return {contents, warnings: [`AppDelegate is not Swift (${language}): ${byHand}`]};
  if (contents.includes(MARK)) return {contents, warnings};
  const lines = contents.split('\n');

  // 1. The module import, after the file's last import line.
  if (!/^\s*(?:@\w+\s+)*(?:(?:public|internal|private|fileprivate)\s+)?import\s+AstryxPlatform\b/m.test(contents)) {
    let last = -1;
    lines.forEach((line, i) => {
      if (/^\s*(?:@\w+\s+)*(?:(?:public|internal|private|fileprivate)\s+)?import\s+\w/.test(line)) last = i;
    });
    lines.splice(last + 1, 0, `import AstryxPlatform ${MARK}`);
  }

  // 2. The launch steps, first in didFinishLaunching.
  const launch = bodyOpen(lines, /\bdidFinishLaunchingWithOptions\b/);
  if (launch < 0) {
    warnings.push(`AppDelegate has no application(_:didFinishLaunchingWithOptions:): ${byHand}`);
  } else {
    const indent = indentAfter(lines, launch, '    ');
    lines.splice(launch + 1, 0, `${indent}AstryxAppLifecycle.applicationWillLaunch() ${MARK}`);
  }

  // 3. The module name, on the AppDelegate class.
  const app = classBody(lines, 'AppDelegate');
  if (!app) {
    warnings.push(`AppDelegate.swift has no class AppDelegate: ${byHand}`);
  } else if (lines.slice(app.open, app.close).some(line => /\breactNativeFactoryModuleName\b/.test(line))) {
    warnings.push('AppDelegate declares its own reactNativeFactoryModuleName: return AstryxAppLifecycle.launchModule(orDefault: <your module>) from it for launch-argument module selection');
  } else {
    const indent = indentAfter(lines, app.open, '  ');
    lines.splice(app.open + 1, 0, `${indent}var reactNativeFactoryModuleName: String { AstryxAppLifecycle.launchModule(orDefault: "main") } ${MARK}`, '');
  }

  // 4. The root view controller, on the React Native factory delegate.
  const factory = classBody(lines, 'ReactNativeDelegate');
  if (!factory) {
    warnings.push('AppDelegate.swift has no class ReactNativeDelegate: override createRootViewController() in the React Native factory delegate to return AstryxAppLifecycle.rootViewController() ?? super.createRootViewController()');
  } else if (lines.slice(factory.open, factory.close).some(line => /\bcreateRootViewController\b/.test(line))) {
    warnings.push('ReactNativeDelegate overrides createRootViewController(): return AstryxAppLifecycle.rootViewController() from it when not nil, for status bar forwarding');
  } else {
    const indent = indentAfter(lines, factory.open, '  ');
    lines.splice(
      factory.open + 1,
      0,
      `${indent}override func createRootViewController() -> UIViewController { ${MARK}`,
      `${indent}${indent}AstryxAppLifecycle.rootViewController() ?? super.createRootViewController()`,
      `${indent}}`,
      '',
    );
  }
  return {contents: lines.join('\n'), warnings};
}

module.exports = {applyAppDelegate, MARK};
