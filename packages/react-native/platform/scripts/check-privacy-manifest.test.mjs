// Copyright (c) Meta Platforms, Inc. and affiliates.

// Self-test of rule P8's check (scripts/check-privacy-manifest.mjs): the scanner's families and what it ignores, the
// manifest reader, the reason-code table, and the whole check over a small fake package in a temporary directory — a
// clean tree passes, and each kind of drift (a call without a declaration, a declaration without a call, a wrong reason
// code, a declaration block disagreeing with the manifest, a manifest the podspec or Package.swift would not ship, a
// missing block, a tracking flag) fails by name. The real package is checked last. `npm run platform:test:scripts`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';

import {PLATFORM, REASON_CODES, REQUIRED_REASON_APIS, checkPrivacyManifests, checkReasonCodes, readPrivacyManifest, scanRequiredReasonApis, stripComments, subspecs} from './check-privacy-manifest.mjs';

const manifestXml = (types, {tracking = false, collected = '<array/>', extra = ''} = {}) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<!-- a comment the reader skips -->
<plist version="1.0">
<dict>
\t<key>NSPrivacyAccessedAPITypes</key>
\t<array>
${Object.entries(types).map(([category, reasons]) => `\t\t<dict>\n\t\t\t<key>NSPrivacyAccessedAPIType</key>\n\t\t\t<string>${category}</string>\n\t\t\t<key>NSPrivacyAccessedAPITypeReasons</key>\n\t\t\t<array>\n${reasons.map(reason => `\t\t\t\t<string>${reason}</string>`).join('\n')}\n\t\t\t</array>\n\t\t</dict>`).join('\n')}
\t</array>
\t<key>NSPrivacyCollectedDataTypes</key>
\t${collected}
\t<key>NSPrivacyTracking</key>
\t<${tracking}/>${extra}
</dict>
</plist>
`;

const FT = 'NSPrivacyAccessedAPICategoryFileTimestamp';
const BOOT = 'NSPrivacyAccessedAPICategorySystemBootTime';
const DISK = 'NSPrivacyAccessedAPICategoryDiskSpace';
const KEYS = 'NSPrivacyAccessedAPICategoryActiveKeyboards';
const DEFAULTS = 'NSPrivacyAccessedAPICategoryUserDefaults';

/** A fake package: platform/ with declarations, ios/ sources and manifests, common/, the shell template; the podspec and Package.swift beside it. */
function fakePackage({sources = {}, manifests = {}, privacy = {}, podspec, packageSwift, template} = {}) {
  const pkg = fs.mkdtempSync(path.join(os.tmpdir(), 'privacy-check-'));
  const platform = path.join(pkg, 'platform');
  const put = (relative, text) => {
    fs.mkdirSync(path.dirname(path.join(pkg, relative)), {recursive: true});
    fs.writeFileSync(path.join(pkg, relative), text);
  };
  for (const name of ['core', 'camera', 'preview']) {
    put(`platform/declarations/${name}.json`, JSON.stringify({schemaVersion: 1, capability: name, ios: {privacy: privacy[name] ?? {accessedApiTypes: []}}, android: {}}, null, 2));
  }
  put('platform/declarations/schema.json', '{}');
  put('platform/declarations/index.json', '{}');
  // Sources: core's, a capability's, the shared C++ and a test folder (ignored).
  put('platform/ios/AstryxCore.mm', sources.core ?? '@implementation AstryxCore\n@end\n');
  put('platform/common/cpp/AstryxShared/Shared.cpp', sources.common ?? 'int shared() { return 1; }\n');
  put('platform/ios/camera/AstryxCamera.mm', sources.camera ?? '@implementation AstryxCamera\n@end\n');
  put('platform/ios/preview/AstryxPreview.mm', sources.preview ?? '@implementation AstryxPreview\n@end\n');
  put('platform/ios/Tests/CoreTests.mm', sources.tests ?? '// NSUserDefaults in a test is not a call of the pod\n[NSUserDefaults standardUserDefaults];\n');
  for (const [name, text] of Object.entries(manifests)) put(name === 'core' ? 'platform/ios/PrivacyInfo.xcprivacy' : `platform/ios/${name}/PrivacyInfo.xcprivacy`, text);
  put('platform/shell/templates/ios/HelloWorld/PrivacyInfo.xcprivacy', template ?? manifestXml({[FT]: ['C617.1'], [DEFAULTS]: ['CA92.1'], [BOOT]: ['35F9.1']}));
  put('AstryxPlatform.podspec', podspec ?? `Pod::Spec.new do |s|
  s.subspec 'Core' do |core|
    core.resource_bundles = {'AstryxPlatform_privacy' => ['platform/ios/PrivacyInfo.xcprivacy'], 'AstryxPlatform_publicSuffix' => ['platform/resources/public-suffix.txt']}
  end
  Dir.each_child(File.join(__dir__, 'platform/ios')) do |dir|
    s.subspec dir.capitalize do |cap|
      privacy = "platform/ios/#{dir}/PrivacyInfo.xcprivacy"
      cap.resource_bundles = {"AstryxPlatform_#{dir}_privacy" => [privacy]} if File.exist?(File.join(__dir__, privacy))
    end
  end
end
`);
  const withManifests = Object.keys(manifests).filter(name => name !== 'core').sort();
  put('Package.swift', packageSwift ?? `// swift-tools-version: 5.9
let capabilityPrivacyManifests: [String] = [${withManifests.map(name => `"${name}"`).join(', ')}]
let corePrivacyManifest = "ios/PrivacyInfo.xcprivacy"
// resources: [.copy(corePrivacyManifest), .copy("resources/public-suffix.txt")],
// resources: privacyManifest.map { .copy($0) },
`);
  return {pkg, platform};
}

const problemsOf = options => checkPrivacyManifests({platform: fakePackage(options).platform}).problems;
const expectProblem = (problems, pattern) => assert.ok(problems.some(problem => pattern.test(problem)), `expected a problem matching ${pattern}; got:\n${problems.join('\n')}`);

test('the scanner finds each family by its API names, in Objective-C, Swift and C, and ignores strings and comments', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'privacy-scan-'));
  const put = (name, text) => fs.writeFileSync(path.join(dir, name), text);
  put('a.mm', [
    'NSDictionary *attrs = [NSFileManager.defaultManager attributesOfItemAtPath:p error:nil];', // 1 file timestamp
    'NSTimeInterval up = NSProcessInfo.processInfo.systemUptime;', // 2 boot time
    '[url getResourceValue:&n forKey:NSURLVolumeAvailableCapacityForImportantUsageKey error:nil];', // 3 disk space
    'NSArray *modes = UITextInputMode.activeInputModes;', // 4 keyboards
    'NSString *text = @"NSUserDefaults is only a string here";', // 5 string: not a call
    '// [NSUserDefaults standardUserDefaults] in a comment', // 6 comment: not a call
    '/* a block comment', // 7
    '   with mach_absolute_time() inside', // 8
    '*/ [NSUserDefaults standardUserDefaults];', // 9 user defaults after the block ends
  ].join('\n'));
  put('b.swift', 'let date = try FileManager.default.attributesOfItem(atPath: p)[.modificationDate]\nlet d = UserDefaults.standard\n');
  put('c.cpp', 'struct stat st;\nif (fstat(fd, &st) == 0) {}\nstatvfs(path, &vfs);\nmach_absolute_time();\n');
  const files = ['a.mm', 'b.swift', 'c.cpp'].map(name => path.join(dir, name));
  const use = scanRequiredReasonApis(files, dir);
  // fstat( is a file-timestamp API (st_mtime), statvfs( a disk-space one.
  assert.deepEqual(use[FT], ['a.mm:1', 'b.swift:1', 'c.cpp:2']);
  assert.deepEqual(use[BOOT], ['a.mm:2', 'c.cpp:4']);
  assert.deepEqual(use[DISK], ['a.mm:3', 'c.cpp:3']);
  assert.deepEqual(use[KEYS], ['a.mm:4']);
  assert.deepEqual(use[DEFAULTS], ['a.mm:9', 'b.swift:2']);
  assert.deepEqual(Object.keys(scanRequiredReasonApis([], dir)), []);
  // Identifiers that merely contain the names are not calls.
  const noise = path.join(dir, 'd.mm');
  fs.writeFileSync(noise, 'AstryxStatistics stats; myStatusBar(); theUserDefaultsName = 1; systemUptimeLabel = 2; aStat(x);\n');
  assert.deepEqual(scanRequiredReasonApis([noise], dir), {});
  fs.rmSync(dir, {recursive: true, force: true});
});

test('stripComments keeps line numbers: a block comment leaves its newlines behind', () => {
  const text = 'a\n/* one\ntwo\nthree */ b // tail\nc "x // y" d\n';
  const stripped = stripComments(text);
  assert.equal(stripped.split('\n').length, text.split('\n').length);
  assert.equal(stripped.split('\n')[3].trim(), 'b');
  assert.equal(stripped.split('\n')[4], 'c "" d');
});

test('every family has a pattern and a reason-code table, and the tables agree', () => {
  assert.deepEqual(Object.keys(REQUIRED_REASON_APIS).sort(), Object.keys(REASON_CODES).sort());
  for (const codes of Object.values(REASON_CODES)) for (const code of codes) assert.match(code, /^[0-9A-F]{4}\.\d$/);
  assert.deepEqual(checkReasonCodes({[FT]: ['C617.1', 'DDA9.1']}, 'm'), []);
  assert.deepEqual(checkReasonCodes({[FT]: ['CA92.1']}, 'm'), ['m: CA92.1 is not a reason code Apple lists for NSPrivacyAccessedAPICategoryFileTimestamp (DDA9.1, C617.1, 3B52.1, 0A2A.1)']);
  assert.equal(checkReasonCodes({NSPrivacyAccessedAPICategoryNope: ['X']}, 'm').length, 1);
});

test('the manifest reader: families and reasons, the flags, comments skipped; a malformed manifest is a problem, not a crash', () => {
  const read = readPrivacyManifest(manifestXml({[FT]: ['C617.1'], [DISK]: ['E174.1', '85F4.1']}), 'm');
  assert.deepEqual(read.problems, []);
  assert.deepEqual(read.types, {[FT]: ['C617.1'], [DISK]: ['85F4.1', 'E174.1']});
  assert.equal(read.tracking, false);
  assert.deepEqual(read.collectedDataTypes, []);
  assert.equal(read.trackingDomains, undefined);
  assert.equal(readPrivacyManifest('<plist version="1.0"><dict><key>a</key><string>x</dict></plist>', 'm').problems.length, 1);
  assert.equal(readPrivacyManifest('<plist version="1.0"><array/></plist>', 'm').problems[0], 'm: the root is not a dict');
  const twice = readPrivacyManifest(manifestXml({[FT]: ['C617.1']}).replace('</array>\n\t<key>NSPrivacyCollectedDataTypes', `\t<dict><key>NSPrivacyAccessedAPIType</key><string>${FT}</string><key>NSPrivacyAccessedAPITypeReasons</key><array><string>DDA9.1</string></array></dict>\n\t</array>\n\t<key>NSPrivacyCollectedDataTypes`), 'm');
  assert.equal(twice.problems.length, 1);
  assert.match(twice.problems[0], /repeats/);
  const noReasons = readPrivacyManifest(`<plist version="1.0"><dict><key>NSPrivacyAccessedAPITypes</key><array><dict><key>NSPrivacyAccessedAPIType</key><string>${FT}</string></dict></array></dict></plist>`, 'm');
  assert.match(noReasons.problems[0], /no NSPrivacyAccessedAPITypeReasons/);
});

test('subspecs: core takes ios/ outside the capability folders plus common/; a capability its folder; test folders are excluded', () => {
  const {platform} = fakePackage({sources: {common: 'int shared() { return 1; }\n'}});
  const list = subspecs(platform);
  assert.deepEqual(list.map(subspec => subspec.name), ['core', 'camera', 'preview']);
  const names = subspec => subspec.files.map(file => path.relative(platform, file)).sort();
  assert.deepEqual(names(list[0]), ['common/cpp/AstryxShared/Shared.cpp', 'ios/AstryxCore.mm']);
  assert.deepEqual(names(list[1]), ['ios/camera/AstryxCamera.mm']);
  assert.equal(list[0].bundle, 'AstryxPlatform_privacy');
  assert.equal(list[1].bundle, 'AstryxPlatform_camera_privacy');
  fs.rmSync(path.dirname(platform), {recursive: true, force: true});
});

const CLEAN = {
  sources: {core: 'x = NSFileManager.defaultManager; [x attributesOfItemAtPath:p error:nil];\n', preview: 't = NSProcessInfo.processInfo.systemUptime;\n'},
  manifests: {core: manifestXml({[FT]: ['C617.1']}), preview: manifestXml({[BOOT]: ['35F9.1']})},
  privacy: {core: {accessedApiTypes: [{category: FT, reasons: ['C617.1'], note: 'the picked copy'}]}, preview: {accessedApiTypes: [{category: BOOT, reasons: ['35F9.1']}]}},
};

test('a clean package passes, and the usage names each call site', () => {
  const {platform, pkg} = fakePackage(CLEAN);
  const {problems, usage} = checkPrivacyManifests({platform});
  assert.deepEqual(problems, []);
  assert.deepEqual(usage.core, {[FT]: ['platform/ios/AstryxCore.mm:1']});
  assert.deepEqual(usage.preview, {[BOOT]: ['platform/ios/preview/AstryxPreview.mm:1']});
  assert.deepEqual(usage.camera, {});
  fs.rmSync(pkg, {recursive: true, force: true});
});

test('a call without a manifest fails; a manifest without a call fails; a family used but not declared, or declared but not used, fails', () => {
  expectProblem(problemsOf({...CLEAN, manifests: {preview: CLEAN.manifests.preview}}), /platform\/ios\/PrivacyInfo\.xcprivacy is missing: core calls NSPrivacyAccessedAPICategoryFileTimestamp \(platform\/ios\/AstryxCore\.mm:1\)/);
  expectProblem(problemsOf({...CLEAN, sources: {...CLEAN.sources, preview: 'nothing\n'}}), /platform\/ios\/preview\/PrivacyInfo\.xcprivacy exists but no source of preview calls/);
  expectProblem(problemsOf({...CLEAN, sources: {...CLEAN.sources, core: `${CLEAN.sources.core}[url getResourceValue:&n forKey:NSURLVolumeAvailableCapacityKey error:nil];\n`}}), /platform\/ios\/PrivacyInfo\.xcprivacy does not declare NSPrivacyAccessedAPICategoryDiskSpace, which platform\/ios\/AstryxCore\.mm:2 call/);
  expectProblem(problemsOf({...CLEAN, manifests: {...CLEAN.manifests, core: manifestXml({[FT]: ['C617.1'], [DISK]: ['E174.1']})}}), /platform\/ios\/PrivacyInfo\.xcprivacy declares NSPrivacyAccessedAPICategoryDiskSpace, which no source of core calls/);
  // The shared C++ counts as core.
  expectProblem(problemsOf({...CLEAN, sources: {...CLEAN.sources, common: 'struct statvfs v; statvfs(p, &v);\n'}}), /does not declare NSPrivacyAccessedAPICategoryDiskSpace, which platform\/common\/cpp\/AstryxShared\/Shared\.cpp:1 call/);
  // A test folder's call is not the pod's.
  assert.deepEqual(problemsOf({...CLEAN, sources: {...CLEAN.sources, tests: '[NSUserDefaults standardUserDefaults];\n'}}), []);
});

test('a reason code Apple does not list for the family fails, in the manifest and in the declaration', () => {
  expectProblem(problemsOf({...CLEAN, manifests: {...CLEAN.manifests, core: manifestXml({[FT]: ['35F9.1']})}}), /PrivacyInfo\.xcprivacy: 35F9\.1 is not a reason code Apple lists for NSPrivacyAccessedAPICategoryFileTimestamp/);
  expectProblem(problemsOf({...CLEAN, privacy: {...CLEAN.privacy, core: {accessedApiTypes: [{category: FT, reasons: ['C617.9']}]}}}), /declarations\/core\.json: C617\.9 is not a reason code/);
});

test('the declaration block and the manifest carry the same families and codes; a missing block fails; a block on a capability without calls fails', () => {
  expectProblem(problemsOf({...CLEAN, privacy: {...CLEAN.privacy, core: {accessedApiTypes: [{category: FT, reasons: ['C617.1', 'DDA9.1']}]}}}), /declarations\/core\.json: ios\.privacy declares .* but platform\/ios\/PrivacyInfo\.xcprivacy declares/);
  expectProblem(problemsOf({...CLEAN, privacy: {...CLEAN.privacy, preview: {accessedApiTypes: []}}}), /declarations\/preview\.json: ios\.privacy declares .* but platform\/ios\/preview\/PrivacyInfo\.xcprivacy declares/);
  expectProblem(problemsOf({...CLEAN, privacy: {...CLEAN.privacy, camera: {accessedApiTypes: [{category: DEFAULTS, reasons: ['CA92.1']}]}}}), /declarations\/camera\.json: ios\.privacy declares NSPrivacyAccessedAPICategoryUserDefaults but camera has no manifest and calls no required-reason API/);
  const {platform, pkg} = fakePackage(CLEAN);
  fs.writeFileSync(path.join(platform, 'declarations', 'camera.json'), JSON.stringify({schemaVersion: 1, capability: 'camera', ios: {}, android: {}}));
  expectProblem(checkPrivacyManifests({platform}).problems, /declarations\/camera\.json: ios\.privacy\.accessedApiTypes is missing/);
  fs.rmSync(pkg, {recursive: true, force: true});
});

test('appReasons: a code the app needs for a platform value — valid for the family, not the platform\'s own, one option per code, never in the subspec\'s manifest', () => {
  const withApp = appReasons => ({...CLEAN, privacy: {...CLEAN.privacy, core: {accessedApiTypes: [{category: FT, reasons: ['C617.1'], appReasons}]}}});
  assert.deepEqual(problemsOf(withApp([{reason: 'DDA9.1', option: 'displaysFileDates', note: 'the app shows a file date'}])), []);
  expectProblem(problemsOf(withApp([{reason: 'E174.1', option: 'displaysFileDates', note: 'x'}])), /appReasons\[0\]: E174\.1 is not a reason code Apple lists for NSPrivacyAccessedAPICategoryFileTimestamp/);
  expectProblem(problemsOf(withApp([{reason: 'C617.1', option: 'displaysFileDates', note: 'x'}])), /C617\.1 is already one of the platform's own reasons/);
  expectProblem(problemsOf(withApp([{reason: 'DDA9.1', option: 'Displays-Dates', note: 'x'}])), /is not a plugin option name/);
  expectProblem(problemsOf(withApp([{reason: 'DDA9.1', option: 'displaysFileDates', note: ''}])), /needs reason, option and note/);
  expectProblem(problemsOf(withApp([{reason: 'DDA9.1', option: 'shows', note: 'x'}, {reason: '3B52.1', option: 'shows', note: 'y'}])), /option shows is also used for/);
  // The subspec's manifest carrying the app's code is a problem on the manifest, not a pass.
  expectProblem(problemsOf({...withApp([{reason: 'DDA9.1', option: 'displaysFileDates', note: 'x'}]), manifests: {...CLEAN.manifests, core: manifestXml({[FT]: ['C617.1', 'DDA9.1']})}}), /PrivacyInfo\.xcprivacy declares DDA9\.1 for NSPrivacyAccessedAPICategoryFileTimestamp, which .*declarations\/core\.json lists as an app reason \(privacy\.displaysFileDates\)/);
});

test('tracking, collected data types and tracking domains: false, empty and absent-or-empty, or the manifest fails', () => {
  expectProblem(problemsOf({...CLEAN, manifests: {...CLEAN.manifests, core: manifestXml({[FT]: ['C617.1']}, {tracking: true})}}), /NSPrivacyTracking must be false/);
  expectProblem(problemsOf({...CLEAN, manifests: {...CLEAN.manifests, core: manifestXml({[FT]: ['C617.1']}, {collected: '<array><dict/></array>'})}}), /NSPrivacyCollectedDataTypes must be an empty array/);
  expectProblem(problemsOf({...CLEAN, manifests: {...CLEAN.manifests, core: manifestXml({[FT]: ['C617.1']}, {extra: '\n\t<key>NSPrivacyTrackingDomains</key>\n\t<array><string>example.com</string></array>'})}}), /NSPrivacyTrackingDomains must be absent or empty/);
  assert.deepEqual(problemsOf({...CLEAN, manifests: {...CLEAN.manifests, core: manifestXml({[FT]: ['C617.1']}, {extra: '\n\t<key>NSPrivacyTrackingDomains</key>\n\t<array/>'})}}), []);
});

test('shipping: the podspec bundle for each manifest, Package.swift\'s generated list and core resource', () => {
  expectProblem(problemsOf({...CLEAN, podspec: "Pod::Spec.new do |s|\n  s.subspec 'Core' do |core|\n    core.resource_bundles = {'AstryxPlatform_publicSuffix' => ['platform/resources/public-suffix.txt']}\n  end\nend\n"}), /AstryxPlatform\.podspec does not ship platform\/ios\/PrivacyInfo\.xcprivacy as the 'AstryxPlatform_privacy' resource bundle/);
  expectProblem(problemsOf({...CLEAN, podspec: "Pod::Spec.new do |s|\n  s.subspec 'Core' do |core|\n    core.resource_bundles = {'AstryxPlatform_privacy' => ['platform/ios/PrivacyInfo.xcprivacy']}\n  end\nend\n"}), /does not ship platform\/ios\/preview\/PrivacyInfo\.xcprivacy as the 'AstryxPlatform_preview_privacy' resource bundle/);
  expectProblem(problemsOf({...CLEAN, packageSwift: 'let capabilityPrivacyManifests: [String] = []\nlet corePrivacyManifest = "ios/PrivacyInfo.xcprivacy"\nresources: [.copy(corePrivacyManifest)],\nresources: privacyManifest.map { .copy($0) },\n'}), /Package\.swift: capabilityPrivacyManifests is \[\] but the capabilities with a manifest are \[preview\]/);
  expectProblem(problemsOf({...CLEAN, packageSwift: 'let capabilityPrivacyManifests: [String] = ["preview"]\nresources: privacyManifest.map { .copy($0) },\n'}), /Package\.swift: core's target does not ship ios\/PrivacyInfo\.xcprivacy as a resource/);
  expectProblem(problemsOf({...CLEAN, packageSwift: 'let capabilityPrivacyManifests: [String] = ["preview"]\nlet corePrivacyManifest = "ios/PrivacyInfo.xcprivacy"\nresources: [.copy(corePrivacyManifest)],\n'}), /a capability target does not ship its PrivacyInfo\.xcprivacy/);
  expectProblem(problemsOf({...CLEAN, packageSwift: '// nothing generated\n'}), /has no `let capabilityPrivacyManifests: \[String\] =` line/);
});

test('the shell template\'s manifest is held to the reason-code table; a subspec without sources fails rather than passing empty', () => {
  expectProblem(problemsOf({...CLEAN, template: manifestXml({[DEFAULTS]: ['C617.1']})}), /templates\/ios\/HelloWorld\/PrivacyInfo\.xcprivacy: C617\.1 is not a reason code Apple lists for NSPrivacyAccessedAPICategoryUserDefaults/);
  const {platform, pkg} = fakePackage(CLEAN);
  fs.rmSync(path.join(platform, 'ios', 'camera'), {recursive: true, force: true});
  expectProblem(checkPrivacyManifests({platform}).problems, /camera: no source file to scan/);
  fs.rmSync(pkg, {recursive: true, force: true});
});

test('the real package passes: every required-reason API call is declared in its manifest, its declaration, the podspec and Package.swift', () => {
  const {problems, usage} = checkPrivacyManifests();
  assert.deepEqual(problems, []);
  // What the platform declares today (a new family here is a manifest, a declaration and a CHANGELOG line, not a test edit).
  assert.deepEqual(Object.keys(usage.core).sort(), [DISK, FT]);
  const core = JSON.parse(fs.readFileSync(path.join(PLATFORM, 'declarations', 'core.json'), 'utf8'));
  assert.deepEqual(core.ios.privacy.accessedApiTypes.find(entry => entry.category === DISK).appReasons.map(({reason, option}) => ({reason, option})), [{reason: '85F4.1', option: 'displaysAvailableBytes'}]);
  // The Preview compile cache checks, marks used and evicts its own entry files in Library/Caches by modification date (C617.1).
  if (usage.preview) assert.deepEqual(Object.keys(usage.preview).sort(), [BOOT, FT].sort());
  // AstryxPdfModule names a page's picture after the document's size and modification date (C617.1).
  assert.deepEqual(Object.keys(usage.pdf), [FT]);
  for (const [name, use] of Object.entries(usage)) if (!['core', 'preview', 'pdf'].includes(name)) assert.deepEqual(use, {}, `${name} calls a required-reason API`);
});
