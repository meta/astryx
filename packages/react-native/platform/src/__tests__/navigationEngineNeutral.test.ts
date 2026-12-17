// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The navigation capability's engine-neutral iOS halves (the platform's native seam, platform/seam/README.md) name no
 * React Native type: their sources import no React Native header and use no RCT or Fabric type, so another engine
 * compiles and runs them as they are. React Native's component views (AstryxStackHostView.mm and the others) are the
 * only place React Native appears; the hosted test AstryxNavigationEngineNeutralTests.m compiles the headers as plain
 * Objective-C and drives a stack and tabs without React Native. The presentation host's half is checked the same way.
 */
import fs from 'node:fs';
import path from 'node:path';

const ios = path.join(__dirname, '../../ios');

// The neutral classes and the helpers they compile with (the bar chrome is the stack screen's), relative to ios/.
const NEUTRAL = [
  'navigation/AstryxStackHostSurfaceView.h',
  'navigation/AstryxStackHostSurfaceView.mm',
  'navigation/AstryxStackScreenSurfaceView.h',
  'navigation/AstryxStackScreenSurfaceView.mm',
  'navigation/AstryxHeaderSlotSurfaceView.h',
  'navigation/AstryxHeaderSlotSurfaceView.mm',
  'navigation/AstryxStackScreenChrome.h',
  'navigation/AstryxStackScreenChrome.mm',
  'navigation/AstryxTabsHostSurfaceView.h',
  'navigation/AstryxTabsHostSurfaceView.mm',
  'navigation/AstryxTabScreenSurfaceView.h',
  'navigation/AstryxTabScreenSurfaceView.mm',
  'navigation/AstryxTabAccessorySurfaceView.h',
  'navigation/AstryxTabAccessorySurfaceView.mm',
  'presentation/AstryxPresentationHostSurfaceView.h',
  'presentation/AstryxPresentationHostSurfaceView.mm',
];

/** The source without its comments (a comment may name React Native's classes to explain the difference). */
function code(file: string): string {
  return fs
    .readFileSync(path.join(ios, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

describe('engine-neutral navigation halves', () => {
  test.each(NEUTRAL)(
    '%s imports no React Native header and names no React Native type',
    file => {
      const source = code(file);
      expect(source).not.toMatch(
        /#\s*(import|include)\s*[<"](React|react|ReactCommon|yoga)\//,
      );
      expect(source).not.toMatch(/\bRCT[A-Z]\w*/);
      expect(source).not.toMatch(
        /\bfacebook::react\b|\bRCTComponentViewProtocol\b|\bRCTViewComponentView\b/,
      );
      expect(source).not.toMatch(/ShadowNode|LayoutMetrics|EventEmitter/);
    },
  );

  test.each(NEUTRAL.filter(file => file.endsWith('SurfaceView.h')))(
    '%s declares a plain UIView that adopts its seam protocol',
    file => {
      const name = path.basename(file, '.h');
      const seam = name.replace(/SurfaceView$/, 'Host');
      expect(code(file)).toMatch(
        new RegExp(`@interface ${name} : UIView <${seam}>`),
      );
    },
  );

  // Another engine imports them from the pod (<AstryxPlatform/…>): each is a public header of the AstryxPlatform pod and
  // reaches its seam protocol the same way.
  test.each(NEUTRAL.filter(file => file.endsWith('SurfaceView.h')))(
    '%s is a public header of the pod',
    file => {
      const podspec = fs.readFileSync(
        path.join(__dirname, '../../../AstryxPlatform.podspec'),
        'utf8',
      );
      expect(podspec).toContain(`    platform/ios/${file}\n`);
      const seam = path.basename(file, '.h').replace(/SurfaceView$/, 'Host');
      expect(code(file)).toContain(`#import <AstryxPlatform/${seam}.h>`);
    },
  );
});
