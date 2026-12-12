// Copyright (c) Meta Platforms, Inc. and affiliates.

// The open sign-in's URL claim (openURL.js) in Expo SDK 58's template SceneDelegate and AppDelegate, written once; an
// override the app already has gets the claim first in its body; a file that is not Swift gets a warning.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {applySceneDelegate, applyAppDelegateOpenURL, MARK} = require('./openURL');
const {applyAppDelegate} = require('./appDelegate');

/** Expo SDK 58's template SceneDelegate.swift (expo-template-bare-minimum 58.0.35). */
const SCENE = `internal import Expo

@objc(SceneDelegate)
class SceneDelegate: ExpoAppSceneDelegate {
  // Extension point for config plugins.
}
`;

/** Expo SDK 58's template AppDelegate.swift (expo-template-bare-minimum 58.0.35). */
const APP = `internal import Expo
import React
import ReactAppDependencyProvider

@main
class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  // Extension point for config-plugins

  override func sourceURL(for bridge: RCTBridge) -> URL? {
    bridge.bundleURL ?? bundleURL()
  }
}
`;

/** The SDK 57-and-earlier template's Linking override (an app delegate that calls RCTLinkingManager itself). */
const LINKING = `
  // Linking API
  public override func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    return super.application(app, open: url, options: options) || RCTLinkingManager.application(app, open: url, options: options)
  }
}

class ReactNativeDelegate`;

const lineOf = (text, needle) => text.split('\n').findIndex(line => line.includes(needle));

test('SceneDelegate: the unclaimed contexts only reach Expo, written once', () => {
  const {contents, warnings} = applySceneDelegate(SCENE);
  assert.deepEqual(warnings, []);
  assert.ok(lineOf(contents, 'import AstryxPlatform') === lineOf(contents, 'internal import Expo') + 1);
  const decl = lineOf(contents, 'override func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {');
  assert.ok(decl > lineOf(contents, 'class SceneDelegate: ExpoAppSceneDelegate {'));
  assert.equal(lineOf(contents, 'let unclaimed = AstryxOpenURLUnclaimedContexts(URLContexts)'), decl + 1);
  assert.equal(lineOf(contents, 'if !unclaimed.isEmpty { super.scene(scene, openURLContexts: unclaimed) }'), decl + 2);
  assert.ok(contents.includes('// Extension point for config plugins.'), 'the rest of the file stays');
  assert.equal(applySceneDelegate(contents).contents, contents, 'a second prebuild changes nothing');
});

test('SceneDelegate: the app\'s own override gets the claim first, under its parameter\'s name', () => {
  const own = SCENE.replace('  // Extension point for config plugins.\n', '  override func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {\n    track(contexts)\n    super.scene(scene, openURLContexts: contexts)\n  }\n');
  const {contents, warnings} = applySceneDelegate(own);
  assert.deepEqual(warnings, []);
  const decl = lineOf(contents, 'openURLContexts contexts: Set<UIOpenURLContext>) {');
  assert.equal(lineOf(contents, 'let contexts = AstryxOpenURLUnclaimedContexts(contexts)'), decl + 1);
  assert.equal(lineOf(contents, 'if contexts.isEmpty { return }'), decl + 2);
  assert.equal(lineOf(contents, 'track(contexts)'), decl + 3);
  assert.equal(contents.match(/func scene\(/g).length, 1, 'no second override');
});

test('AppDelegate: an override that claims first and calls super, after the lifecycle calls, one import', () => {
  const lifecycle = applyAppDelegate(APP).contents;
  const {contents, warnings} = applyAppDelegateOpenURL(lifecycle);
  assert.deepEqual(warnings, []);
  assert.equal(contents.match(/import AstryxPlatform/g).length, 1);
  const decl = lineOf(contents, 'public override func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {');
  assert.ok(decl > lineOf(contents, 'class AppDelegate:') && decl < lineOf(contents, 'class ReactNativeDelegate:'));
  assert.equal(lineOf(contents, 'AstryxOpenURLClaimURL(url, options[.sourceApplication] as? String) || super.application(app, open: url, options: options)'), decl + 1);
  assert.ok(contents.includes('AstryxAppLifecycle.applicationWillLaunch()'), 'the lifecycle calls stay');
  assert.equal(applyAppDelegateOpenURL(contents).contents, contents, 'a second prebuild changes nothing');
  assert.equal(applyAppDelegate(contents).contents, contents, 'nor does the lifecycle mod after it');
});

test('AppDelegate: the SDK 57 Linking override gets the claim first in its body', () => {
  const old = APP.replace('}\n\nclass ReactNativeDelegate', LINKING);
  const {contents, warnings} = applyAppDelegateOpenURL(old);
  assert.deepEqual(warnings, []);
  const open = contents.split('\n').findIndex((line, i) => i > lineOf(contents, 'open url: URL') && line.includes(') -> Bool {'));
  assert.ok(open > 0);
  assert.equal(contents.split('\n')[open + 1].trim(), `if AstryxOpenURLClaimURL(url, options[.sourceApplication] as? String) { return true } ${MARK}`);
  assert.equal(contents.match(/open url: URL/g).length, 1, 'no second override');
});

test('a file that is not Swift, or an AppDelegate on no Expo base, is left as it is with the call to add', () => {
  const objc = '#import "AppDelegate.h"\n@implementation AppDelegate\n@end\n';
  assert.equal(applyAppDelegateOpenURL(objc, 'objcpp').contents, objc);
  assert.match(applyAppDelegateOpenURL(objc, 'objcpp').warnings[0], /not Swift \(objcpp\).*AstryxOpenURLClaimURL/);
  assert.match(applySceneDelegate(objc, 'objc').warnings[0], /not Swift \(objc\).*AstryxOpenURLUnclaimedContexts/);
  const plain = APP.replace('class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider', 'class AppDelegate: UIResponder, UIApplicationDelegate');
  const result = applyAppDelegateOpenURL(plain);
  assert.equal(result.contents, plain);
  assert.match(result.warnings[0], /does not subclass ExpoAppDelegate/);
});

test('the calls are the library\'s declared entry points', () => {
  const header = fs.readFileSync(path.join(__dirname, '..', '..', 'react-native', 'platform', 'ios', 'AstryxOpenURLClaim.h'), 'utf8');
  for (const name of ['BOOL AstryxOpenURLClaimURL(NSURL *url, NSString *_Nullable sourceApplication);', 'NSSet<UIOpenURLContext *> *AstryxOpenURLUnclaimedContexts(NSSet<UIOpenURLContext *> *contexts);']) assert.ok(header.includes(name), name);
});
