// Copyright (c) Meta Platforms, Inc. and affiliates.

// The AppDelegate mod (appDelegate.js): the library's three app-lifecycle calls in Expo SDK 58's template AppDelegate,
// written once; an AppDelegate that already declares a member keeps it, with a warning; a non-Swift one gets a warning.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {applyAppDelegate, MARK} = require('./appDelegate');

/** Expo SDK 58's template AppDelegate.swift (expo-template-bare-minimum 58.0.35). */
const TEMPLATE = `internal import Expo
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

const lineOf = (text, needle) => text.split('\n').findIndex(line => line.includes(needle));

test('the three calls, in their places, written once', () => {
  const {contents, warnings} = applyAppDelegate(TEMPLATE);
  assert.deepEqual(warnings, []);
  assert.ok(lineOf(contents, 'import AstryxPlatform') > lineOf(contents, 'import ReactAppDependencyProvider'));
  assert.ok(lineOf(contents, 'import AstryxPlatform') < lineOf(contents, '@main'));
  // First statement of didFinishLaunching: before the factory exists.
  assert.equal(lineOf(contents, 'AstryxAppLifecycle.applicationWillLaunch()'), lineOf(contents, ') -> Bool {') + 1);
  assert.ok(lineOf(contents, 'AstryxAppLifecycle.applicationWillLaunch()') < lineOf(contents, 'let delegate = ReactNativeDelegate()'));
  // The module name on the AppDelegate class, the root view controller on the factory delegate.
  const module = lineOf(contents, 'var reactNativeFactoryModuleName: String { AstryxAppLifecycle.launchModule(orDefault: "main") }');
  assert.ok(module > lineOf(contents, 'class AppDelegate:') && module < lineOf(contents, 'class ReactNativeDelegate:'));
  assert.ok(lineOf(contents, 'override func createRootViewController() -> UIViewController {') > lineOf(contents, 'class ReactNativeDelegate:'));
  assert.ok(contents.includes('AstryxAppLifecycle.rootViewController() ?? super.createRootViewController()'));
  // Indented as the class bodies are; the rest of the file unchanged.
  assert.ok(contents.includes('\n    AstryxAppLifecycle.applicationWillLaunch() '));
  assert.ok(contents.includes('\n  var reactNativeFactoryModuleName'));
  assert.equal(contents.split('\n').filter(line => !line.includes(MARK) && !line.includes('AstryxAppLifecycle.rootViewController()') && line !== '  }' && line !== '').join('\n'), TEMPLATE.split('\n').filter(line => line !== '  }' && line !== '').join('\n'));
  // A second prebuild changes nothing.
  assert.equal(applyAppDelegate(contents).contents, contents);
});

test('an AppDelegate that declares the members itself keeps them, with a warning naming the call', () => {
  const own = TEMPLATE.replace('  var window: UIWindow?\n', '  var window: UIWindow?\n  var reactNativeFactoryModuleName: String { "app" }\n').replace('  // Extension point for config-plugins\n', '  override func createRootViewController() -> UIViewController { UIViewController() }\n');
  const {contents, warnings} = applyAppDelegate(own);
  assert.equal(contents.match(/reactNativeFactoryModuleName/g).length, 1);
  assert.equal(contents.match(/createRootViewController/g).length, 1);
  assert.ok(contents.includes('AstryxAppLifecycle.applicationWillLaunch()'), 'the launch steps are still written');
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /launchModule\(orDefault:/);
  assert.match(warnings[1], /AstryxAppLifecycle\.rootViewController\(\)/);
});

test('an AppDelegate that is not Swift is left as it is, with the calls to add by hand', () => {
  const objc = '#import "AppDelegate.h"\n@implementation AppDelegate\n@end\n';
  const {contents, warnings} = applyAppDelegate(objc, 'objcpp');
  assert.equal(contents, objc);
  assert.match(warnings[0], /not Swift \(objcpp\).*applicationWillLaunch/);
});

test('the calls are the library\'s declared entry points', () => {
  const header = fs.readFileSync(path.join(__dirname, '..', '..', 'react-native', 'platform', 'ios', 'app', 'AstryxAppLifecycle.h'), 'utf8');
  for (const name of ['+ (void)applicationWillLaunch;', 'NS_SWIFT_NAME(launchModule(orDefault:))', '+ (nullable UIViewController *)rootViewController;']) assert.ok(header.includes(name), name);
});
