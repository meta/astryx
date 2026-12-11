// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Intl.PluralRules polyfill (src/i18n/pluralRules.ts): dormant where the engine has PluralRules (Node, an engine
 * that ships it), installed where it has none (`test/hermesIntl.ts`'s Hermes, as on device),
 * idempotent, the library's own class and data (no third-party package), matching locales without `Intl.Locale`, and the development
 * guard for modules that read the rules early. The class itself is checked against formatjs and ICU in
 * internal/pluralRulesLite.test.ts.
 */
import '../shell/plural-data/ru';
import fs from 'fs';
import path from 'path';
import {
  describeWithHermesIntl,
  HERMES_MISSING_INTL,
} from '../../test/hermesIntl';
import {intlSupport} from './intlSupport';
import {PluralRulesLite} from './internal/pluralRulesLite';
import {
  firstEarlyPluralRulesReader,
  installPluralRulesPolyfill,
  warnIfPluralRulesReadEarly,
} from './pluralRules';

const NativePluralRules = Intl.PluralRules;

describe('on an engine with Intl.PluralRules', () => {
  it("leaves the engine's rules in place: the polyfill stays dormant", () => {
    expect(installPluralRulesPolyfill()).toBe('native');
    expect(Intl.PluralRules).toBe(NativePluralRules);
  });

  it('never loads the en data module (the engine has its own rules)', () => {
    jest.isolateModules(() => {
      jest.doMock('../shell/plural-data/en', () => {
        throw new Error('the en data module was loaded');
      });
      const fresh = require('./pluralRules') as typeof import('./pluralRules');
      expect(fresh.installPluralRulesPolyfill()).toBe('native');
    });
    jest.dontMock('../shell/plural-data/en');
  });
});

describeWithHermesIntl('on Hermes (no Intl.PluralRules)', () => {
  it('the probe still reports PluralRules absent before the library installs it (a Hermes that ships it flips this)', () => {
    expect(intlSupport.pluralRules()).toBe(false);
  });

  it('installs the polyfill once; a second call keeps it', () => {
    expect(installPluralRulesPolyfill()).toBe('installed');
    const installed = Intl.PluralRules;
    expect(installed).toBe(PluralRulesLite);
    expect(installed).not.toBe(NativePluralRules);
    expect(installPluralRulesPolyfill()).toBe('already-installed');
    expect(Intl.PluralRules).toBe(installed);
    expect(intlSupport.pluralRules()).toBe(true);
  });

  it('gives CLDR categories for a locale with data (registered before the install), en by default', () => {
    installPluralRulesPolyfill();
    expect(new Intl.PluralRules('ru').select(21)).toBe('one');
    expect(new Intl.PluralRules('ru').select(3)).toBe('few');
    expect(new Intl.PluralRules('ru').select(5)).toBe('many');
    expect(new Intl.PluralRules('en').select(1)).toBe('one');
    expect(new Intl.PluralRules('en').select(2)).toBe('other');
    expect(
      new Intl.PluralRules('en').resolvedOptions().pluralCategories,
    ).toEqual(expect.arrayContaining(['one', 'other']));
  });

  it('matches locales without Intl.Locale (Hermes has none): a region falls back to its language, then to en', () => {
    installPluralRulesPolyfill();
    expect(typeof (Intl as unknown as {Locale?: unknown}).Locale).toBe(
      'undefined',
    );
    expect(new Intl.PluralRules('ru-RU').select(22)).toBe('few');
    expect(new Intl.PluralRules('ar-EG').resolvedOptions().locale).toBe('en');
    // ECMA-402: the requested tags that have a match, as requested.
    expect(Intl.PluralRules.supportedLocalesOf(['ru-RU', 'xx'])).toEqual([
      'ru-RU',
    ]);
  });

  it("installs with no third-party package: the class and its en data are the library's own", () => {
    jest.isolateModules(() => {
      jest.doMock('@formatjs/intl-pluralrules', () => {
        throw new Error("formatjs's code was loaded");
      });
      jest.doMock('@formatjs/intl-pluralrules/locale-data/en.js', () => {
        throw new Error("formatjs's en data was loaded");
      });
      // Evaluating the module installs it (as the library's entries do); the call then finds it in place.
      const fresh = require('./pluralRules') as typeof import('./pluralRules');
      expect(fresh.installPluralRulesPolyfill()).toBe('already-installed');
      expect(new Intl.PluralRules('en').select(1)).toBe('one');
      expect(new Intl.PluralRules('en', {type: 'ordinal'}).select(2)).toBe(
        'two',
      );
    });
    jest.dontMock('@formatjs/intl-pluralrules');
    jest.dontMock('@formatjs/intl-pluralrules/locale-data/en.js');
  });

  it('reads no third-party package anywhere in its source', () => {
    for (const file of ['pluralRules.ts', 'internal/pluralRulesLite.ts']) {
      const source = fs.readFileSync(path.join(__dirname, file), 'utf8');
      expect(source).not.toMatch(/(?:require\(|from |import )['"]@formatjs\//);
    }
  });
});

describe('the development guard for modules that read Intl.PluralRules before the install', () => {
  const SELF =
    'node_modules/@astryxdesign/react-native/src/i18n/pluralRules.ts';
  // Factories as Metro's development table keeps them: functions whose source names what they read.
  function early() {
    return new Intl.PluralRules('en');
  }
  function quiet() {
    return 1;
  }
  const table = new Map<number, unknown>([
    [1, {verboseName: SELF, isInitialized: true, factory: quiet}],
    [
      2,
      {
        verboseName:
          'node_modules/@astryxdesign/react-native/src/i18n/numbers.ts',
        isInitialized: true,
        factory: early,
      },
    ],
    [
      3,
      {
        verboseName: 'node_modules/@formatjs/intl-pluralrules/index.js',
        isInitialized: true,
        factory: early,
      },
    ],
    [
      4,
      {
        verboseName: 'src/screens/Importer.tsx',
        isInitialized: true,
        factory: early,
        dependencyMap: [2],
      },
    ],
    [5, {verboseName: 'src/later.ts', isInitialized: false, factory: early}],
    [
      6,
      {
        verboseName: 'src/plural.ts',
        isInitialized: true,
        factory: early,
        dependencyMap: [7],
      },
    ],
    [7, {verboseName: 'src/util.ts', isInitialized: true, factory: quiet}],
  ]);

  it('names the first evaluated module outside the library that reads the rules and does not import the library', () => {
    expect(firstEarlyPluralRulesReader(table)).toBe('src/plural.ts');
    expect(firstEarlyPluralRulesReader(Object.fromEntries(table))).toBe(
      'src/plural.ts',
    );
  });

  it('finds nothing without its own record, without such a module, or without a table', () => {
    expect(
      firstEarlyPluralRulesReader(
        new Map([...table].filter(([id]) => id !== 1)),
      ),
    ).toBeNull();
    expect(
      firstEarlyPluralRulesReader(
        new Map([...table].filter(([id]) => id !== 6)),
      ),
    ).toBeNull();
    expect(firstEarlyPluralRulesReader(undefined)).toBeNull();
  });

  it('warns once in development, never outside it', () => {
    const globals = globalThis as {__DEV__?: boolean | undefined};
    const dev = globals.__DEV__;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      globals.__DEV__ = false;
      expect(warnIfPluralRulesReadEarly(table)).toBeNull();
      globals.__DEV__ = true;
      expect(warnIfPluralRulesReadEarly(table)).toBe('src/plural.ts');
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]?.[0])).toContain(
        'src/plural.ts reads Intl.PluralRules',
      );
      expect(warnIfPluralRulesReadEarly(table)).toBeNull();
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      globals.__DEV__ = dev;
      warn.mockRestore();
    }
  });
});

describe('test/hermesIntl.probe.json (the contracts runtime:Intl row) agrees with the Hermes probe', () => {
  type Status = 'required' | 'absent' | 'polyfilled';
  // A feature is a status, `{status, note}`, or `{android, ios, note?}` (contracts.json's schema).
  type Feature =
    | Status
    | {status: Status; note?: string}
    | {android: Status; ios: Status; note?: string};
  const probe = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, '../../test/hermesIntl.probe.json'),
      'utf8',
    ),
  ) as {name: string; platforms: string[]; features: Record<string, Feature>};
  const statusOn = (feature: Feature, platform: 'android' | 'ios'): Status =>
    typeof feature === 'string'
      ? feature
      : 'status' in feature
        ? feature.status
        : feature[platform];
  const missingOn = (feature: Feature) =>
    (['android', 'ios'] as const).filter(
      platform => statusOn(feature, platform) !== 'required',
    );

  it('every member the probe removes is absent or polyfilled in the row, and nothing else is', () => {
    const removed = HERMES_MISSING_INTL.map(member =>
      member.replace('.prototype.', '.').replace(' (iOS)', ''),
    );
    const notRequired = Object.entries(probe.features)
      .filter(([, status]) => missingOn(status).length > 0)
      .map(([name]) => name);
    expect([...notRequired].sort()).toEqual([...removed].sort());
    expect(missingOn(probe.features['NumberFormat.formatToParts']!)).toEqual([
      'ios',
    ]);
    expect(probe.platforms).toEqual(['android', 'ios']);
  });

  it('PluralRules is the one polyfilled member (the suite above installs it where the engine lacks it)', () => {
    expect(
      Object.entries(probe.features)
        .filter(
          ([, feature]) =>
            statusOn(feature, 'android') === 'polyfilled' ||
            statusOn(feature, 'ios') === 'polyfilled',
        )
        .map(([name]) => name),
    ).toEqual(['PluralRules']);
  });
});
