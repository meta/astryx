// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The deprecated `./platform` entry (removed in 0.2.0) says so once where an app imports it: one development
 * `console.warn` naming the replacement when the entry's index is evaluated (once per module registry, as in an app's
 * bundle), none in a release build; the package root says nothing. The React Navigation entries are checked in their own
 * Jest project (src/navigation-legacy/deprecatedEntry.test.ts: React Navigation's ESM).
 */
// A module (its helpers stay local beside the other deprecated-entry test's).
export {};
const notice = (entry: string): RegExp =>
  new RegExp(
    `^\\[astryx\\] @astryxdesign/react-native/${entry.replace('/', '\\/')} is deprecated: `,
  );

function warningsWhile(run: () => void): string[] {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  try {
    jest.isolateModules(run);
    return warn.mock.calls
      .map(call => String(call[0]))
      .filter(text => text.startsWith('[astryx] @astryxdesign/react-native/'));
  } finally {
    warn.mockRestore();
  }
}

function withoutDev(run: () => void): void {
  const host = globalThis as {__DEV__?: boolean | undefined};
  const dev = host.__DEV__;
  host.__DEV__ = false;
  try {
    run();
  } finally {
    host.__DEV__ = dev;
  }
}

const loadPlatform = (): unknown => require('../platform');

describe('the deprecated ./platform entry', () => {
  it('warns once in development, naming its replacement and 0.2.0', () => {
    const warnings = warningsWhile(() => {
      loadPlatform();
      loadPlatform();
    });
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(notice('platform'));
    expect(warnings[0]).toContain('import from @astryxdesign/react-native');
    expect(warnings[0]).toContain('Removed in 0.2.0');
  });

  it('says nothing in a release build', () => {
    withoutDev(() => expect(warningsWhile(loadPlatform)).toEqual([]));
  });

  it('importing the package root says nothing', () => {
    expect(warningsWhile(() => require('../index'))).toEqual([]);
  });
});
