// Copyright (c) Meta Platforms, Inc. and affiliates.

// The navigation hosts load icon images in one place: ios/navigation/AstryxNavigationIcon.mm, through core's icon cache
// and its Preview boundary (AstryxIconCache mayLoadURI:inNamespace:). No other navigation source may read a file, fetch
// a URL or resolve an image by name itself — a private loader would skip the boundary (and the shared session would send
// the app's cookies). The XCTest is ios/Tests/AstryxNavigationIconSecurityTests.mm.
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

const DIR = join(__dirname, '..', '..', 'ios', 'navigation');
const LOADER = 'AstryxNavigationIcon.mm';
const FORBIDDEN =
  /NSURLSession|dataWithContentsOfURL|dataWithContentsOfFile|imageWithContentsOfFile|initWithContentsOfFile|\bimageNamed:|contentsOfURL:/;

describe('navigation icon sources', () => {
  const sources = readdirSync(DIR).filter(name => /\.(mm|m|h)$/.test(name));

  it('only the shared icon loader reads, fetches or names an image', () => {
    const offenders = sources
      .filter(name => name !== LOADER)
      .flatMap(name =>
        readFileSync(join(DIR, name), 'utf8')
          .split('\n')
          .map((line, index) => ({name, line: index + 1, text: line}))
          .filter(
            ({text}) => !text.trim().startsWith('//') && FORBIDDEN.test(text),
          ),
      )
      .map(({name, line, text}) => `${name}:${line}: ${text.trim()}`);
    expect(offenders).toEqual([]);
  });

  it('the stack bar items and the tab buttons both call the loader with their runtime namespace', () => {
    for (const name of [
      'AstryxStackScreenChrome.mm',
      'AstryxTabScreenSurfaceView.mm',
    ]) {
      const source = readFileSync(join(DIR, name), 'utf8');
      // The loader's namespace argument is the host's runtime namespace (inline, or a local taken from it just before).
      const inline =
        /AstryxNavigationIconImage\([^;]*\[self runtimeNamespace\]/s.test(
          source,
        );
      const local =
        /NSString \*ns = \[self runtimeNamespace\];[\s\S]*?AstryxNavigationIconImage\([^;]*\buri\b[^;]*, ns, /.test(
          source,
        );
      expect([name, inline || local]).toEqual([name, true]);
    }
  });

  it('a tab not on screen yet loads no image URI; the tabs host reloads every tab icon when it moves into a window', () => {
    const host = readFileSync(
      join(DIR, 'AstryxTabsHostSurfaceView.mm'),
      'utf8',
    );
    expect(host).toMatch(
      /- \(void\)didMoveToWindow[\s\S]*?for \(AstryxTabScreenSurfaceView \*screen in \[_screens copy\]\) \[screen reloadImageIfNamespaceChanged\];/,
    );
    const source = readFileSync(
      join(DIR, 'AstryxTabScreenSurfaceView.mm'),
      'utf8',
    );
    expect(source).toMatch(
      /uri\.length > 0 && ns == nil && \(self\.host == nil \|\| self\.host\.window == nil\) && self\.window == nil\) \{\s*_imageNamespaceKnown = NO;\s*_image = AstryxNavigationIconImage\(sf, glyph, nil,/,
    );
  });

  it('both hosts resolve the namespace through the shared rule (a lookup miss inside a project host is a project)', () => {
    for (const name of [
      'AstryxStackScreenChrome.mm',
      'AstryxTabScreenSurfaceView.mm',
    ]) {
      expect([
        name,
        /AstryxNavigationRuntimeNamespace\(/.test(
          readFileSync(join(DIR, name), 'utf8'),
        ),
      ]).toEqual([name, true]);
    }
  });

  it('the loader asks the icon cache before it loads', () => {
    const loader = readFileSync(join(DIR, LOADER), 'utf8');
    expect(loader).toMatch(/\[AstryxIconCache mayLoadURI:uri inNamespace:ns\]/);
    expect(loader).not.toMatch(FORBIDDEN);
  });
});
