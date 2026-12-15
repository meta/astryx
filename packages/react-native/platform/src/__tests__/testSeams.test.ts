// Copyright (c) Meta Platforms, Inc. and affiliates.

// Test seams compile only into the XCTest build (security 8205f6fa): the WebRTC hardening override
// (AstryxWebSetPrivateHardeningForTesting and its variable) sits inside `#if ASTRYX_TEST_SEAMS`, and the podspec defines
// that macro only for the XCTest pod install (ASTRYX_POD_TESTS=1). The built-binary check is
// platform/scripts/check-release-test-seams.sh (run by the app's Release build script). Source facts only.
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(__dirname, '../../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

/** The lines of `source` outside every `#if ASTRYX_TEST_SEAMS … #endif` block (nested #if counted). */
function outsideSeams(source: string): string[] {
  const out: string[] = [];
  const stack: boolean[] = [];
  for (const line of source.split('\n')) {
    const trimmed = line.trim();
    if (/^#\s*if/.test(trimmed)) {
      stack.push(/^#\s*if\s+ASTRYX_TEST_SEAMS\b/.test(trimmed));
      continue;
    }
    if (/^#\s*endif/.test(trimmed)) {
      stack.pop();
      continue;
    }
    if (!stack.includes(true)) {
      out.push(line);
    }
  }
  return out;
}

describe('test seams', () => {
  it.each([
    'platform/ios/web/AstryxWebHardening.h',
    'platform/ios/web/AstryxWebHardening.mm',
  ])('%s: the hardening override exists only under ASTRYX_TEST_SEAMS', file => {
    const source = read(file);
    expect(source).toContain('AstryxWebSetPrivateHardeningForTesting');
    const outside = outsideSeams(source).join('\n');
    expect(outside).not.toMatch(
      /AstryxWebSetPrivateHardeningForTesting|sPrivateHardeningOverride/,
    );
  });

  it('the podspec defines ASTRYX_TEST_SEAMS only for the XCTest pod install', () => {
    const podspec = read('AstryxPlatform.podspec');
    const at = podspec.indexOf('ASTRYX_TEST_SEAMS=1');
    expect(at).toBeGreaterThan(0);
    expect(
      podspec.lastIndexOf("if ENV['ASTRYX_POD_TESTS'] == '1'", at),
    ).toBeGreaterThan(0);
    expect(podspec.split('ASTRYX_TEST_SEAMS=1').length).toBe(2);
  });

  it('the binary check also refuses a built app whose Info.plist sets a profile-only test key (AstryxCrashReportsTestTrigger) to true', () => {
    const check = fs.readFileSync(
      path.join(root, 'platform/scripts/check-release-test-seams.sh'),
      'utf8',
    );
    const declarations = JSON.parse(
      fs.readFileSync(
        path.join(root, 'platform/declarations/core.json'),
        'utf8',
      ),
    );
    const profileOnly = (
      declarations.ios.infoPlist as Array<{key: string; profileOnly?: boolean}>
    )
      .filter(entry => entry.profileOnly)
      .map(entry => entry.key);
    for (const key of profileOnly) {
      expect(check).toContain(key);
    }
  });

  it('the XCTest run reinstalls the app pods without the test seams on any exit', () => {
    const tests = read('platform/scripts/ios-unit-tests.sh');
    expect(tests).toMatch(/trap restore EXIT/);
    expect(tests).toMatch(/restore\(\) \{[\s\S]*?pod install[\s\S]*?\}/);
  });
});
