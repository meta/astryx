// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Swift Package Manager linker (plugin/swiftpm.js): the capability products it puts on the app target, that it is
// idempotent and replacing (the set becomes the list), that it reuses React Native's package reference to the same
// path, and that a bare project without React Native's SwiftPM marker is refused. The pbxproj toolkit is React Native's
// (scripts/spm/spm-pbxproj), resolved from the example app's node_modules. Run: node --test platform/plugin/.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const os = require('os');
const {applySwiftPackageProducts, linkCapabilities, productName, PACKAGE_PATH, SPM_MARKER} = require('./swiftpm');

const REPO = path.join(__dirname, '..', '..', '..', '..');
const PACKAGE = path.join(__dirname, '..', '..');
// React Native's toolkit, from the package's development dependencies (or a root install); without one the suite skips.
const toolkit = (() => {
  try {
    return require(require.resolve('react-native/scripts/spm/spm-pbxproj', {paths: [PACKAGE, REPO]}));
  } catch {
    return null;
  }
})();
const skip = toolkit == null && 'react-native 0.88 is not installed here (install the package\'s development dependencies), so its pbxproj toolkit cannot be required';

/** A project as React Native's `spm add` leaves it: the Autolinked package reference and product on the app target. */
const PBXPROJ = `// !$*UTF8*$!
{
	archiveVersion = 1;
	classes = {
	};
	objectVersion = 54;
	objects = {

/* Begin PBXBuildFile section */
		13B07FBC1A68108700A75B9A /* AppDelegate.swift in Sources */ = {isa = PBXBuildFile; fileRef = 13B07FB01A68108700A75B9A /* AppDelegate.swift */; };
		AA11111111111111111111A1 /* Autolinked in Frameworks */ = {isa = PBXBuildFile; productRef = AA11111111111111111111A2 /* Autolinked */; };
/* End PBXBuildFile section */

/* Begin PBXFrameworksBuildPhase section */
		13B07F8C1A680F5B00A75B9A /* Frameworks */ = {
			isa = PBXFrameworksBuildPhase;
			buildActionMask = 2147483647;
			files = (
				AA11111111111111111111A1 /* Autolinked in Frameworks */,
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
/* End PBXFrameworksBuildPhase section */

/* Begin PBXNativeTarget section */
		13B07F861A680F5B00A75B9A /* App */ = {
			isa = PBXNativeTarget;
			buildConfigurationList = 13B07F931A680F5B00A75B9A /* Build configuration list for PBXNativeTarget "App" */;
			buildPhases = (
				13B07F871A680F5B00A75B9A /* Sources */,
				13B07F8C1A680F5B00A75B9A /* Frameworks */,
				13B07F8E1A680F5B00A75B9A /* Resources */,
			);
			buildRules = (
			);
			dependencies = (
			);
			name = App;
			packageProductDependencies = (
				AA11111111111111111111A2 /* Autolinked */,
			);
			productName = App;
			productReference = 13B07F961A680F5B00A75B9A /* App.app */;
			productType = "com.apple.product-type.application";
		};
/* End PBXNativeTarget section */

/* Begin PBXProject section */
		83CBB9F71A601CBA00E9B192 /* Project object */ = {
			isa = PBXProject;
			buildConfigurationList = 83CBB9FA1A601CBA00E9B192 /* Build configuration list for PBXProject "App" */;
			compatibilityVersion = "Xcode 12.0";
			developmentRegion = en;
			hasScannedForEncodings = 0;
			mainGroup = 83CBB9F61A601CBA00E9B192;
			packageReferences = (
				AA11111111111111111111A3 /* XCLocalSwiftPackageReference "build/generated/autolinking" */,
			);
			productRefGroup = 83CBBA001A601CBA00E9B192 /* Products */;
			projectDirPath = "";
			projectRoot = "";
			targets = (
				13B07F861A680F5B00A75B9A /* App */,
			);
		};
/* End PBXProject section */

/* Begin XCLocalSwiftPackageReference section */
		AA11111111111111111111A3 /* XCLocalSwiftPackageReference "build/generated/autolinking" */ = {
			isa = XCLocalSwiftPackageReference;
			relativePath = build/generated/autolinking;
		};
/* End XCLocalSwiftPackageReference section */

/* Begin XCSwiftPackageProductDependency section */
		AA11111111111111111111A2 /* Autolinked */ = {
			isa = XCSwiftPackageProductDependency;
			package = AA11111111111111111111A3 /* XCLocalSwiftPackageReference "build/generated/autolinking" */;
			productName = Autolinked;
		};
/* End XCSwiftPackageProductDependency section */
	};
	rootObject = 83CBB9F71A601CBA00E9B192 /* Project object */;
}
`;

const section = (text, name) => text.slice(text.indexOf(`/* Begin ${name} section */`), text.indexOf(`/* End ${name} section */`));
const body = (text, uuid) => {
  const object = toolkit.findObjectByUuid(text, uuid);
  return text.slice(object.bodyOpen, object.bodyClose);
};

test('links one product per capability, through a package reference to the autolinker path', {skip}, () => {
  const out = applySwiftPackageProducts(PBXPROJ, ['camera', 'controls'], toolkit);
  assert.match(section(out, 'XCLocalSwiftPackageReference'), new RegExp(`relativePath = ${PACKAGE_PATH};`));
  assert.equal((section(out, 'XCLocalSwiftPackageReference').match(/isa = XCLocalSwiftPackageReference/g) ?? []).length, 2, 'React Native\'s reference stays, one of ours is added');
  for (const name of ['AstryxPlatform-Camera', 'AstryxPlatform-Controls']) {
    assert.match(section(out, 'XCSwiftPackageProductDependency'), new RegExp(`productName = "${name}";`));
    assert.match(section(out, 'PBXBuildFile'), new RegExp(`/\\* ${name} in Frameworks \\*/ = \\{isa = PBXBuildFile; productRef = [0-9A-F]{24} /\\* ${name} \\*/; ?\\};`));
    assert.match(body(out, '13B07F861A680F5B00A75B9A'), new RegExp(`packageProductDependencies = \\([^)]*/\\* ${name} \\*/`), 'on the app target');
    assert.match(body(out, '13B07F8C1A680F5B00A75B9A'), new RegExp(`files = \\([^)]*/\\* ${name} in Frameworks \\*/`), 'in the Frameworks phase');
  }
  // The product dependency names the package reference to this package's path, not the Autolinked one.
  const dep = /([0-9A-F]{24}) \/\* AstryxPlatform-Camera \*\/ = \{/.exec(section(out, 'XCSwiftPackageProductDependency'))[1];
  assert.match(body(out, dep), new RegExp(`package = [0-9A-F]{24} /\\* XCLocalSwiftPackageReference "${PACKAGE_PATH}" \\*/;`));
  assert.match(body(out, 'AA11111111111111111111A2'), /productName = Autolinked;/, 'the autolinked product is untouched');
  assert.equal(productName('web'), 'AstryxPlatform-Web');
});

test('is idempotent, and replacing: the set of this package\'s products becomes the list', {skip}, () => {
  const once = applySwiftPackageProducts(PBXPROJ, ['camera', 'controls'], toolkit);
  assert.equal(applySwiftPackageProducts(once, ['controls', 'camera'], toolkit), once, 'the same list again changes nothing');
  const next = applySwiftPackageProducts(once, ['web'], toolkit);
  assert.doesNotMatch(next, /AstryxPlatform-Camera|AstryxPlatform-Controls/, 'dropped capabilities leave every section and list');
  assert.match(next, /productName = "AstryxPlatform-Web";/);
  assert.equal((next.match(/isa = XCLocalSwiftPackageReference/g) ?? []).length, 2, 'the package reference is kept');
  const none = applySwiftPackageProducts(next, [], toolkit);
  assert.doesNotMatch(none, /AstryxPlatform-/, 'core only: no product of this package on the target');
  assert.match(none, /Autolinked in Frameworks/, 'React Native\'s own linking stays');
});

test('a reserved name is accepted and links nothing; an unknown one is refused', {skip}, () => {
  assert.equal(applySwiftPackageProducts(PBXPROJ, [], toolkit), PBXPROJ);
  assert.throws(() => applySwiftPackageProducts(PBXPROJ, ['camera', 'teleport'], toolkit), /unknown capabilities teleport/);
});

test('linkCapabilities refuses a project React Native has not integrated with SwiftPM, and writes once', {skip}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-swiftpm-'));
  const ios = path.join(dir, 'ios');
  fs.mkdirSync(path.join(ios, 'App.xcodeproj'), {recursive: true});
  fs.writeFileSync(path.join(ios, 'App.xcodeproj', 'project.pbxproj'), PBXPROJ);
  assert.throws(() => linkCapabilities(ios, ['camera'], {projectRoot: PACKAGE}), new RegExp(`no ${SPM_MARKER.replace('.', '\\.')}`));
  fs.writeFileSync(path.join(ios, 'App.xcodeproj', SPM_MARKER), '{}');
  const first = linkCapabilities(ios, ['camera'], {projectRoot: PACKAGE});
  assert.deepEqual(first, {changed: true, linked: ['camera'], products: ['AstryxPlatform-Camera']});
  const second = linkCapabilities(ios, ['camera'], {projectRoot: PACKAGE});
  assert.equal(second.changed, false);
  assert.match(fs.readFileSync(path.join(ios, 'App.xcodeproj', 'project.pbxproj'), 'utf8'), /AstryxPlatform-Camera/);
  fs.rmSync(dir, {recursive: true, force: true});
});
