// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The deprecated navigation entries (`./navigation-legacy`: aliases only since the package dropped React Navigation,
 * removed in 0.2.0; `./navigation-legacy/core`) say so once where an app imports them: one development `console.warn`
 * per entry naming the Astryx router, none in a release build, and importing one entry does not set off another's (the
 * aliases import the core's modules, not its deprecated index).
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

const ENTRIES: ReadonlyArray<{
  entry: string;
  removal: string;
  load: () => unknown;
}> = [
  {
    entry: 'navigation-legacy',
    removal: 'Removed in 0.2.0',
    load: () => require('./index'),
  },
  {
    entry: 'navigation-legacy/core',
    removal:
      'Removed no earlier than the minor after the Android native stack host ships',
    load: () => require('./core/index'),
  },
];

describe('the deprecated React Navigation entries', () => {
  it.each(ENTRIES)(
    './$entry warns once in development, naming the Astryx router and its removal',
    ({entry, removal, load}) => {
      const warnings = warningsWhile(() => {
        load();
        load();
      });
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toMatch(notice(entry));
      expect(warnings[0]).toContain('@astryxdesign/react-native/navigation');
      expect(warnings[0]).toContain(removal);
    },
  );

  it.each(ENTRIES)('./$entry says nothing in a release build', ({load}) => {
    withoutDev(() => expect(warningsWhile(load)).toEqual([]));
  });

  it('importing ./navigation-legacy does not also say ./platform or ./navigation-legacy/core', () => {
    const warnings = warningsWhile(() => require('./index'));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(notice('navigation-legacy'));
  });
});
