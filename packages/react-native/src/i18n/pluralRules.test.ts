// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Plural rules (src/i18n/internal/pluralSelection.ts, read by `pluralCategory`): the engine's `Intl.PluralRules` when
 * it supports the locale, else the optional peer `@formatjs/intl-pluralrules` (a development dependency here) with the
 * locale data an app loads, else the built-in one/other fallback, which warns once per language in development for a
 * language it is wrong for and never in production. `test/hermesIntl.ts` removes `Intl.PluralRules` as Hermes lacks it.
 */
import fs from 'fs';
import path from 'path';
import {
  describeWithHermesIntl,
  HERMES_MISSING_INTL,
} from '../../test/hermesIntl';
import {
  fallbackPluralCategory,
  optionalFormatjsPluralRules,
  resetPluralSelectionForTests,
  selectPlural,
} from './internal/pluralSelection';
import {pluralCategory} from './numbers';

const NativePluralRules = Intl.PluralRules;
const globals = globalThis as {__DEV__?: boolean | undefined};

type FormatjsClass = {
  new (locale: string): {select(n: number): string};
  __addLocaleData(...data: unknown[]): void;
  polyfilled?: boolean;
};

/** formatjs's class (the same module the library resolves), with the locale data of `names` registered on it. */
function formatjsWith(...names: string[]): FormatjsClass {
  const {PluralRules} = require('@formatjs/intl-pluralrules') as {
    PluralRules: FormatjsClass;
  };
  // A locale-data module registers through the global `Intl.PluralRules.__addLocaleData`: make formatjs's the global
  // while it evaluates, as its polyfill does on an engine without rules.
  const saved = Object.getOwnPropertyDescriptor(Intl, 'PluralRules');
  Object.defineProperty(Intl, 'PluralRules', {
    value: PluralRules,
    configurable: true,
    writable: true,
  });
  try {
    jest.isolateModules(() => {
      for (const name of names)
        require(`@formatjs/intl-pluralrules/locale-data/${name}.js`);
    });
  } finally {
    if (saved) Object.defineProperty(Intl, 'PluralRules', saved);
    else delete (Intl as {PluralRules?: unknown}).PluralRules;
  }
  return PluralRules;
}

/** Runs `body` with the optional peer absent, as in an app that did not install it. */
function withoutFormatjs(
  body: (fresh: typeof import('./internal/pluralSelection')) => void,
) {
  jest.isolateModules(() => {
    jest.doMock('@formatjs/intl-pluralrules', () => {
      throw new Error("Cannot find module '@formatjs/intl-pluralrules'");
    });
    jest.doMock('@formatjs/intl-pluralrules/polyfill.js', () => {
      throw new Error(
        "Cannot find module '@formatjs/intl-pluralrules/polyfill.js'",
      );
    });
    body(require('./internal/pluralSelection'));
  });
  jest.dontMock('@formatjs/intl-pluralrules');
  jest.dontMock('@formatjs/intl-pluralrules/polyfill.js');
}

function silenceWarnings() {
  return jest.spyOn(console, 'warn').mockImplementation(() => {});
}

beforeEach(() => resetPluralSelectionForTests());

describe("the engine's Intl.PluralRules comes first", () => {
  it("reads the engine (Node's ICU) for every locale it supports", () => {
    expect(selectPlural('ru', 3)).toEqual({category: 'few', source: 'engine'});
    expect(selectPlural('ar', 0)).toEqual({category: 'zero', source: 'engine'});
    expect(selectPlural('en', 1)).toEqual({category: 'one', source: 'engine'});
    expect(selectPlural('en', 2, 'ordinal')).toEqual({
      category: 'two',
      source: 'engine',
    });
    expect(pluralCategory('pl-PL', 5)).toBe('many');
    expect(Intl.PluralRules).toBe(NativePluralRules);
  });

  it('an engine class (mocked) answers for the locales it supports, and the library installs nothing over it', () => {
    const select = jest.fn(() => 'many');
    class EngineRules {
      static supportedLocalesOf(locales: readonly string[]) {
        return locales.filter(locale => locale.startsWith('xx'));
      }
      select = select;
    }
    const saved = Object.getOwnPropertyDescriptor(Intl, 'PluralRules')!;
    Object.defineProperty(Intl, 'PluralRules', {
      value: EngineRules,
      configurable: true,
      writable: true,
    });
    const warn = silenceWarnings();
    try {
      expect(selectPlural('xx-YY', 4)).toEqual({
        category: 'many',
        source: 'engine',
      });
      expect(select).toHaveBeenCalledWith(4);
      expect(Intl.PluralRules).toBe(EngineRules);
      // A locale the engine does not support is never answered with another language's rules: the next source.
      formatjsWith('ru');
      expect(selectPlural('ru', 3)).toEqual({
        category: 'few',
        source: 'formatjs',
      });
    } finally {
      Object.defineProperty(Intl, 'PluralRules', saved);
      warn.mockRestore();
    }
  });
});

describeWithHermesIntl('on Hermes (no Intl.PluralRules)', () => {
  it('with @formatjs/intl-pluralrules installed: its categories for the locales whose data the app loaded', () => {
    expect(typeof (Intl as {PluralRules?: unknown}).PluralRules).toBe(
      'undefined',
    );
    expect(optionalFormatjsPluralRules()).not.toBeNull();
    formatjsWith('en', 'ru', 'ar');
    expect(selectPlural('ru', 1)).toEqual({
      category: 'one',
      source: 'formatjs',
    });
    expect(selectPlural('ru-RU', 3)).toEqual({
      category: 'few',
      source: 'formatjs',
    });
    expect(pluralCategory('ru', 5)).toBe('many');
    expect(pluralCategory('ru', 21)).toBe('one');
    expect(pluralCategory('ar', 0)).toBe('zero');
    expect(pluralCategory('ar', 2)).toBe('two');
    expect(pluralCategory('ar', 3)).toBe('few');
    expect(pluralCategory('ar', 11)).toBe('many');
    expect(pluralCategory('ar', 100)).toBe('other');
    expect(pluralCategory('en', 1)).toBe('one');
  });

  it('formatjs installed as the global polyfill (polyfilled) counts as formatjs, not the engine', () => {
    const PluralRules = formatjsWith('ru');
    expect(PluralRules.polyfilled).toBe(true);
    Object.defineProperty(Intl, 'PluralRules', {
      value: PluralRules,
      configurable: true,
      writable: true,
    });
    expect(selectPlural('ru', 3)).toEqual({
      category: 'few',
      source: 'formatjs',
    });
  });

  it("formatjs without a locale's data: the fallback, never another language's rules", () => {
    formatjsWith('en');
    const warn = silenceWarnings();
    try {
      expect(selectPlural('pl', 5)).toEqual({
        category: 'other',
        source: 'fallback',
      });
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  it('without the package: the one/other fallback, right for en, es and de', () => {
    withoutFormatjs(fresh => {
      expect(fresh.optionalFormatjsPluralRules()).toBeNull();
      const warn = silenceWarnings();
      try {
        for (const locale of ['en', 'en-US', 'de', 'de-AT']) {
          expect(fresh.selectPlural(locale, 1)).toEqual({
            category: 'one',
            source: 'fallback',
          });
          for (const count of [0, 2, 5, 11, 21, 100, 1000000, 1.5])
            expect(fresh.selectPlural(locale, count).category).toBe('other');
        }
        expect(warn).not.toHaveBeenCalled();
        // Spanish: one/other below a million, as CLDR says; its `many` at whole millions needs the rules, so the
        // fallback serves it with one warning.
        for (const locale of ['es', 'es-MX']) {
          expect(fresh.selectPlural(locale, 1).category).toBe('one');
          for (const count of [0, 2, 5, 11, 21, 100, 1.5])
            expect(fresh.selectPlural(locale, count).category).toBe('other');
        }
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]?.[0])).toContain('"es"');
        warn.mockClear();
        // Ordinals: always 'other' (English's 1st/2nd/3rd need the rules), so the fallback says so once.
        expect(fresh.selectPlural('en', 1, 'ordinal').category).toBe('other');
        expect(fresh.selectPlural('en', 2, 'ordinal').category).toBe('other');
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]?.[0])).toContain(
          'No ordinal plural rules for "en"',
        );
      } finally {
        warn.mockRestore();
      }
    });
  });

  it('the fallback warns once per language it is wrong for, naming the locale, in development only', () => {
    withoutFormatjs(fresh => {
      const warn = silenceWarnings();
      const dev = globals.__DEV__;
      try {
        globals.__DEV__ = false;
        expect(fresh.selectPlural('ru', 3).category).toBe('other');
        expect(fresh.selectPlural('ar', 0).category).toBe('other');
        expect(warn).not.toHaveBeenCalled();
        globals.__DEV__ = true;
        fresh.selectPlural('ru-RU', 3);
        fresh.selectPlural('ru', 5);
        fresh.selectPlural('ru-UA', 1);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]?.[0])).toContain('"ru-RU"');
        expect(String(warn.mock.calls[0]?.[0])).toContain(
          '@formatjs/intl-pluralrules',
        );
        fresh.selectPlural('ar', 0);
        fresh.selectPlural('ar-EG', 2);
        expect(warn).toHaveBeenCalledTimes(2);
        expect(String(warn.mock.calls[1]?.[0])).toContain('"ar"');
        // Portuguese (both variants) has rules the fallback does not know (0 `one` in Brazil, `many` at millions):
        // it warns once for the language.
        fresh.selectPlural('pt-PT', 0);
        expect(warn).toHaveBeenCalledTimes(3);
        fresh.selectPlural('pt-BR', 0);
        expect(warn).toHaveBeenCalledTimes(3);
      } finally {
        globals.__DEV__ = dev;
        warn.mockRestore();
      }
    });
  });

  it("the fallback's rule", () => {
    expect(fallbackPluralCategory(1)).toBe('one');
    expect(fallbackPluralCategory(0)).toBe('other');
    expect(fallbackPluralCategory(1, 'ordinal')).toBe('other');
  });
});

describe('the optional peer', () => {
  it('is resolved only by a guarded require in one module (Metro bundles an app without it)', () => {
    const source = fs.readFileSync(
      path.join(__dirname, 'internal/pluralSelection.ts'),
      'utf8',
    );
    expect(source).toMatch(
      /try \{[\s\S]{0,400}?require\('@formatjs\/intl-pluralrules'\)[\s\S]{0,300}?require\('@formatjs\/intl-pluralrules\/polyfill\.js'\)[\s\S]{0,400}?\} catch \{/,
    );
    expect(source.match(/require\('@formatjs\//g)).toHaveLength(2);
    for (const file of ['pluralRules.ts', 'numbers.ts']) {
      expect(fs.readFileSync(path.join(__dirname, file), 'utf8')).not.toMatch(
        /(?:require\(|from |import )['"]@formatjs\//,
      );
    }
  });

  it('is an optional peer of the package, and a development dependency for these tests (never a dependency)', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8'),
    ) as Record<string, Record<string, unknown> | undefined>;
    expect(pkg.peerDependencies?.['@formatjs/intl-pluralrules']).toBeDefined();
    expect(pkg.peerDependenciesMeta?.['@formatjs/intl-pluralrules']).toEqual({
      optional: true,
    });
    expect(pkg.devDependencies?.['@formatjs/intl-pluralrules']).toBeDefined();
    expect(pkg.dependencies?.['@formatjs/intl-pluralrules']).toBeUndefined();
    expect(
      pkg.optionalDependencies?.['@formatjs/intl-pluralrules'],
    ).toBeUndefined();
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

  it('no member is polyfilled: the library installs no Intl.PluralRules of its own (it reads the optional peer or falls back)', () => {
    expect(
      Object.entries(probe.features)
        .filter(
          ([, feature]) =>
            statusOn(feature, 'android') === 'polyfilled' ||
            statusOn(feature, 'ios') === 'polyfilled',
        )
        .map(([name]) => name),
    ).toEqual([]);
    expect(probe.features.PluralRules).toBe('absent');
  });
});
