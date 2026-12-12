// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. `./internal/config-plugin`: the integration seam a host adapter of the SAME release
// reads from this package (a framework's config plugin, published beside this package as `<name>-<host>`). UNSUPPORTED
// FOR APPS: an internal subpath, outside the public-exports snapshot and the 0.x one-minor notice rule; it may change in any
// release. An adapter peers on this package with a version range, resolves this subpath from the copy the app installed
// (whatever name it is installed under: the open name, the registry alias or an npm alias) and checks SURFACE, the
// seam's revision: a change that breaks what an adapter reads bumps SURFACE; internal.test.cjs pins what adapters read.
//
// Nothing here imports an app framework: it hands over plain functions and data — the shell needs of the listed
// capabilities (index.js), the Swift Package Manager linking (swiftpm.js), and the shell generator's own readers an
// adapter's `astryx.shell` takeover applies to its framework's project (../shell/), so an app keeps ONE description whichever
// shell builds it.
'use strict';

const path = require('path');

/** The installed package's root (the folder holding its package.json) and its manifest. */
const PACKAGE_ROOT = path.resolve(__dirname, '..', '..');
const manifest = require(path.join(PACKAGE_ROOT, 'package.json'));

/** The surface's revision: the adapter refuses a copy whose surface it does not know (bumped on any change here). */
// Revision 2: the library carries the app-lifecycle entry (platform/ios/app/AstryxAppLifecycle.h) whose calls an adapter
// writes into a framework's app delegate.
// Revision 3: the library changes no method at run time and writes no Info.plist key that turns the sign-in's URL claim
// on, so an adapter writes the claim (platform/ios/AstryxOpenURLClaim.h) into the framework's scene and app delegates.
const SURFACE = 3;

const plugin = require('./index');

module.exports = {
  // The capabilities' shell needs, as plain functions and data: apply*, normalize, packageOptions, declarations, …
  ...plugin,
  SURFACE,
  packageRoot: PACKAGE_ROOT,
  name: manifest.name,
  version: manifest.version,
  /** The same functions as one object (index.js). */
  plugin,
  /** Linking the listed capabilities in a project React Native integrated with Swift Package Manager (loaded on use). */
  get swiftpm() {
    return require('./swiftpm');
  },
  /** The shell generator's readers (loaded on use: an app without an `astryx.shell` block never needs them). */
  shell: {
    get manifest() {
      return require('../shell/manifest');
    },
    get index() {
      return require('../shell/index');
    },
    get fonts() {
      return require('../shell/fonts');
    },
    get icon() {
      return require('../shell/icon');
    },
    get format() {
      return require('../shell/format');
    },
    get android() {
      return require('../shell/android');
    },
  },
};
