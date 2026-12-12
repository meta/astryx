// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The open sign-in's URL claim the plugin writes into Expo's iOS delegates at prebuild,
// with the web capability: the two calls of the library's AstryxOpenURLClaim.h (a public header of the AstryxPlatform
// pod), made by the app's own code before anything else sees a URL. The library changes no method at run time, so these
// lines are the only place the claim happens under Expo.
//
// 1. SceneDelegate.swift (Expo SDK 58's template: `class SceneDelegate: ExpoAppSceneDelegate`): `scene(_:openURLContexts:)`
//    hands Expo only `AstryxOpenURLUnclaimedContexts(URLContexts)`. Expo's scene delegate passes each URL to the app
//    delegate's subscribers and then to React Native's Linking, so this is the call that keeps a sign-in callback away
//    from both. An override the app already has gets the same line first in its body.
// 2. AppDelegate.swift: `application(_:open:options:)` answers true at once when `AstryxOpenURLClaimURL` claims the URL,
//    for an app delegate UIKit calls itself (no scene manifest). An override the app already has (the SDK 57-and-earlier
//    template's, which calls RCTLinkingManager) gets the claim first in its body; otherwise one is added that calls super.
//
// Each edit is marked and written once: running prebuild again changes nothing. A file that is not Swift, or a member
// whose shape the edit cannot read, is left as it is with a warning naming the call to add by hand. Pure: text in, text
// out, warnings collected (openURL.test.cjs).
'use strict';

const MARK = '// @astryx open URL claim';
const IMPORT = /^\s*(?:@\w+\s+)*(?:(?:public|internal|private|fileprivate)\s+)?import\s+AstryxPlatform\b/m;
const ANY_IMPORT = /^\s*(?:@\w+\s+)*(?:(?:public|internal|private|fileprivate)\s+)?import\s+\w/;
const HELP = 'the library\'s platform README, "Opened URLs"';

/** `lines` with `import AstryxPlatform` after the last import line (unless the file has it). */
function withImport(lines) {
  if (IMPORT.test(lines.join('\n'))) return;
  let last = -1;
  lines.forEach((line, i) => {
    if (ANY_IMPORT.test(line)) last = i;
  });
  lines.splice(last + 1, 0, `import AstryxPlatform ${MARK}`);
}

/** The indent the first non-empty line after `index` uses, else `fallback`. */
function indentAfter(lines, index, fallback) {
  for (let i = index + 1; i < lines.length; i++) {
    if (lines[i].trim()) return /^\s*/.exec(lines[i])[0] || fallback;
  }
  return fallback;
}

/** The class `name`'s opening and closing lines (brace count from the declaration), or null. */
function classBody(lines, name) {
  const start = lines.findIndex(line => new RegExp(`^\\s*(?:@\\w+(?:\\([^)]*\\))?\\s+)*(?:(?:public|internal|open|final)\\s+)*class\\s+${name}\\b`).test(line));
  if (start < 0) return null;
  let depth = 0;
  let opened = false;
  for (let i = start; i < lines.length; i++) {
    for (const ch of lines[i]) {
      if (ch === '{') depth++, (opened = true);
      else if (ch === '}') depth--;
    }
    if (opened && depth === 0) return {start, open: lines.slice(start).findIndex(line => line.includes('{')) + start, close: i};
  }
  return null;
}

/**
 * The method `func <name>(` inside lines [from, to): its declaration text (to the line with the body's `{`) and that
 * line's index, or null.
 */
function method(lines, from, to, name) {
  for (let i = from; i < to; i++) {
    if (!new RegExp(`\\bfunc\\s+${name}\\s*\\(`).test(lines[i])) continue;
    for (let j = i; j < to && j < i + 10; j++) {
      if (lines[j].includes('{')) return {head: lines.slice(i, j + 1).join(' '), open: j};
    }
    return {head: null, open: -1};
  }
  return null;
}

/** Expo's SceneDelegate.swift with the claim in `scene(_:openURLContexts:)`. Returns {contents, warnings}. */
function applySceneDelegate(contents, language = 'swift') {
  const byHand = `hand on only AstryxOpenURLUnclaimedContexts(URLContexts) in the scene delegate's scene(_:openURLContexts:) (${HELP})`;
  if (language !== 'swift') return {contents, warnings: [`SceneDelegate is not Swift (${language}): ${byHand}`]};
  if (contents.includes(MARK)) return {contents, warnings: []};
  const lines = contents.split('\n');
  const scene = classBody(lines, 'SceneDelegate');
  if (!scene) return {contents, warnings: [`SceneDelegate.swift has no class SceneDelegate: ${byHand}`]};
  const own = method(lines, scene.open + 1, scene.close, 'scene');
  const found = own && /openURLContexts\s+(\w+)\s*:/.exec(own.head ?? '');
  if (own && own.head && /openURLContexts/.test(own.head) && found) {
    // The app's own override: the claim first, under the parameter's own name.
    const indent = indentAfter(lines, own.open, '    ');
    const name = found[1];
    lines.splice(own.open + 1, 0, `${indent}let ${name} = AstryxOpenURLUnclaimedContexts(${name}) ${MARK}`, `${indent}if ${name}.isEmpty { return } ${MARK}`);
  } else if (lines.slice(scene.open, scene.close).some(line => /openURLContexts/.test(line))) {
    return {contents, warnings: [`SceneDelegate declares scene(_:openURLContexts:) in a shape the plugin cannot read: ${byHand}`]};
  } else {
    const indent = indentAfter(lines, scene.open, '  ');
    lines.splice(
      scene.open + 1,
      0,
      `${indent}override func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) { ${MARK}`,
      `${indent}${indent}let unclaimed = AstryxOpenURLUnclaimedContexts(URLContexts)`,
      `${indent}${indent}if !unclaimed.isEmpty { super.scene(scene, openURLContexts: unclaimed) }`,
      `${indent}}`,
      '',
    );
  }
  withImport(lines);
  return {contents: lines.join('\n'), warnings: []};
}

/** Expo's AppDelegate.swift with the claim in `application(_:open:options:)`. Returns {contents, warnings}. */
function applyAppDelegateOpenURL(contents, language = 'swift') {
  const byHand = `return true from the app delegate's application(_:open:options:) when AstryxOpenURLClaimURL(url, options[.sourceApplication] as? String) does, before anything else (${HELP})`;
  if (language !== 'swift') return {contents, warnings: [`AppDelegate is not Swift (${language}): ${byHand}`]};
  if (contents.includes(MARK)) return {contents, warnings: []};
  const lines = contents.split('\n');
  const app = classBody(lines, 'AppDelegate');
  if (!app) return {contents, warnings: [`AppDelegate.swift has no class AppDelegate: ${byHand}`]};
  // `application(_ app: UIApplication, open url: URL, options: …)`: the internal names of the URL and the options.
  let own = null;
  for (let from = app.open + 1; from < app.close; ) {
    const next = method(lines, from, app.close, 'application');
    if (!next) break;
    if (next.head && /\bopen\s+\w+\s*:\s*URL\b/.test(next.head)) {
      own = next;
      break;
    }
    from = Math.max(next.open, from) + 1;
  }
  if (own) {
    const url = /\bopen\s+(\w+)\s*:\s*URL\b/.exec(own.head)[1];
    const options = /\boptions(?:\s+(\w+))?\s*:/.exec(own.head);
    if (!options) return {contents, warnings: [`AppDelegate declares application(_:open:options:) in a shape the plugin cannot read: ${byHand}`]};
    const name = options[1] && options[1] !== '_' ? options[1] : 'options';
    const indent = indentAfter(lines, own.open, '    ');
    lines.splice(own.open + 1, 0, `${indent}if AstryxOpenURLClaimURL(${url}, ${name}[.sourceApplication] as? String) { return true } ${MARK}`);
  } else if (/class\s+AppDelegate\s*:\s*ExpoAppDelegate\b/.test(lines[app.start])) {
    const indent = indentAfter(lines, app.open, '  ');
    lines.splice(
      app.close,
      0,
      '',
      `${indent}public override func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool { ${MARK}`,
      `${indent}${indent}AstryxOpenURLClaimURL(url, options[.sourceApplication] as? String) || super.application(app, open: url, options: options)`,
      `${indent}}`,
    );
  } else {
    return {contents, warnings: [`AppDelegate does not subclass ExpoAppDelegate: ${byHand}`]};
  }
  withImport(lines);
  return {contents: lines.join('\n'), warnings: []};
}

module.exports = {applySceneDelegate, applyAppDelegateOpenURL, MARK};
