// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The parity oracle for the library's Intl.PluralRules (internal/pluralRulesLite.ts) and its CLDR data
 * (src/shell/plural-data, generated from formatjs 6.3.1's locale data), run in the gate with every Jest run. The
 * library's class reads the library's own data modules; formatjs's class reads formatjs's. Three references:
 *   1. formatjs 6.3.1's class (the code the library shipped before; a test-only use of the package), with its own CLDR
 *      data for every locale the package has: categories, locale matching, and `select` / `selectRange` on operands
 *      that format as integers (formatjs builds a decimal operand as `${integer}.${fraction as a number}`, "1.0.05" for
 *      1.05, so its decimal results are not a reference);
 *   2. the engine's own ICU `Intl.PluralRules`, for every locale whose rules are the same version as the package's data
 *      (same categories and the same results on integers): decimals, and the digit options;
 *   3. the engine's ICU `Intl.NumberFormat` (en-US, no grouping) for the formatted string itself: every rounding mode,
 *      increment, priority and trailing-zero option, fraction and significant digits, minimum integer digits.
 * Plus the class's own surface (the spec's errors, names and receivers), and the data itself: every generated module
 * holds the same categories and plural ranges as formatjs's module for its locale, and its rules give the same category
 * for every operand string, ordinal or not, at every exponent.
 */
import fs from 'fs';
import path from 'path';
import {PluralRules as FormatjsPluralRules} from '@formatjs/intl-pluralrules';
import {
  digitOptions,
  formatNumericToString,
  PluralRulesLite,
  toIntlMathematicalValue,
} from './pluralRulesLite';
import type {MathematicalValue, PluralLocaleData} from './pluralRulesLite';

type Entry = {data: PluralLocaleData; locale: string};
type Options = Record<string, unknown>;
const NativePluralRules = Intl.PluralRules;

// Every locale-data module of the package, registered with formatjs's class (the modules call
// `Intl.PluralRules.__addLocaleData`; the `Intl` they see here is a stand-in that hands the data to it).
const DATA_DIR = path.dirname(
  require.resolve('@formatjs/intl-pluralrules/locale-data/en.js'),
);
const LOCALES: string[] = [];
/**
 * Locales whose data compiles a CLDR range on `n` (`n = 0..1`, `n % 100 = 3..10`) as a plain interval
 * (`n >= 0 && n <= 1`). CLDR matches a range only for whole values of n, so these give a range's category to a decimal
 * inside it (formatjs 6.3.1's data compiler; ICU does not). Their decimal results are the data's, not this class's: the
 * ICU comparison of decimals leaves them out, and the integer comparisons keep them. Found from the functions' source.
 */
const DECIMAL_RANGE_DATA = new Set<string>();
/** The 28 such locales in the pinned data (6.3.1); a data bump or a regex drift that changes the set fails here. */
const DECIMAL_RANGE_LOCALES = [
  'ak',
  'ar',
  'ars',
  'be',
  'bho',
  'br',
  'ga',
  'gd',
  'guw',
  'kw',
  'lij',
  'ln',
  'lt',
  'lv',
  'mg',
  'mo',
  'mt',
  'ne',
  'nso',
  'or',
  'pa',
  'prg',
  'ro',
  'scn',
  'shi',
  'ti',
  'tzm',
  'wa',
];
/**
 * How many locales the decimal comparison covers per engine ICU major version (same rules as the data, minus the 28):
 * a coverage regression on a recorded version fails; an ICU version with no count yet skips the check, its title naming
 * the count to record here (the comparison itself runs either way).
 */
const DECIMAL_COVERAGE: Readonly<Record<string, number>> = {
  '76': 183,
  '78': 183,
};
const ICU_MAJOR = String(process.versions.icu).split('.')[0]!;
const FORMATJS_DATA = new Map<string, PluralLocaleData>();
const OWN_DATA = new Map<string, PluralLocaleData>();
const N_RANGE =
  /\bn\b(?:\s*%\s*\d+)?\s*\)?\s*>=\s*\d+\s*&&\s*\(?\s*n\b(?:\s*%\s*\d+)?\s*\)?\s*<=\s*\d+/;
for (const file of fs
  .readdirSync(DATA_DIR)
  .filter(name => name.endsWith('.js'))
  .sort()) {
  const register = (...entries: Entry[]) => {
    for (const entry of entries) {
      LOCALES.push(entry.locale);
      FORMATJS_DATA.set(entry.locale, entry.data);
      if (N_RANGE.test(String(entry.data.fn)))
        DECIMAL_RANGE_DATA.add(entry.locale);
    }
    (
      FormatjsPluralRules as unknown as {
        __addLocaleData: (...e: Entry[]) => void;
      }
    ).__addLocaleData(...entries);
  };
  // eslint-disable-next-line no-new-func
  new Function('Intl', fs.readFileSync(path.join(DATA_DIR, file), 'utf8'))({
    PluralRules: {__addLocaleData: register},
  });
}
(FormatjsPluralRules as unknown as {__defaultLocale: string}).__defaultLocale =
  'en';

// The library's own data modules (src/shell/plural-data), registered with the library's class: each module calls
// `Intl.PluralRules.__addLocaleData`, here a stand-in that keeps what it registers.
const OWN_DATA_DIR = path.join(__dirname, '..', '..', 'shell', 'plural-data');
{
  const real = Object.getOwnPropertyDescriptor(Intl, 'PluralRules')!;
  Object.defineProperty(Intl, 'PluralRules', {
    configurable: true,
    writable: true,
    value: {
      __addLocaleData: (...entries: Entry[]) => {
        for (const entry of entries) OWN_DATA.set(entry.locale, entry.data);
        PluralRulesLite.__addLocaleData(...entries);
      },
    },
  });
  try {
    for (const file of fs
      .readdirSync(OWN_DATA_DIR)
      .filter(name => name.endsWith('.ts'))
      .sort())
      jest.isolateModules(() => {
        require(path.join(OWN_DATA_DIR, file));
      });
  } finally {
    Object.defineProperty(Intl, 'PluralRules', real);
  }
}

const TYPES = ['cardinal', 'ordinal'] as const;
const range = (from: number, to: number) =>
  Array.from({length: to - from + 1}, (_, index) => from + index);
const INTEGERS = [
  ...range(0, 200),
  1000,
  1001,
  1100,
  10000,
  100000,
  1000000,
  1000001,
  2000000,
  10000000,
  1e9,
  1e15,
];
const NEGATIVES = range(1, 30).map(n => -n);
const RANGES: Array<[number, number]> = [
  ...range(0, 25).map(n => [n, n + 1] as [number, number]),
  [0, 0],
  [1, 1],
  [0, 2],
  [1, 5],
  [2, 5],
  [5, 21],
  [11, 21],
  [100, 1000000],
];
const ROUNDING_MODES = [
  'ceil',
  'floor',
  'expand',
  'trunc',
  'halfCeil',
  'halfFloor',
  'halfExpand',
  'halfTrunc',
  'halfEven',
];
/** Locales with rules of every shape, for the option grids (all locales get the default options). */
const REPRESENTATIVE = [
  'en',
  'fr',
  'pt-PT',
  'ru',
  'pl',
  'cs',
  'ar',
  'he',
  'lv',
  'lt',
  'cy',
  'br',
  'ga',
  'sl',
  'mt',
  'ja',
  'it',
  'kw',
];

function report(mismatches: string[]): string {
  return mismatches.length
    ? `${mismatches.length} mismatch(es); the first ${Math.min(50, mismatches.length)}:\n${mismatches.slice(0, 50).join('\n')}`
    : '';
}

describe('PluralRulesLite against formatjs 6.3.1 (same data, integer operands, every locale)', () => {
  it('registers every locale-data module of the package', () => {
    expect(LOCALES.length).toBeGreaterThan(150);
    expect(LOCALES).toEqual(
      expect.arrayContaining(['en', 'ru', 'ar', 'pt-PT']),
    );
  });

  it('the same locale, categories, select and selectRange', () => {
    const mismatches: string[] = [];
    for (const locale of LOCALES) {
      for (const type of TYPES) {
        const ours = new PluralRulesLite(locale, {type});
        const theirs = new FormatjsPluralRules(locale, {
          type,
          localeMatcher: 'lookup',
        });
        const where = `${locale} ${type}`;
        if (ours.resolvedOptions().locale !== theirs.resolvedOptions().locale)
          mismatches.push(
            `${where}: locale ${String(ours.resolvedOptions().locale)} vs ${theirs.resolvedOptions().locale}`,
          );
        const categories = (list: unknown) =>
          [...(list as string[])].sort().join(',');
        if (
          categories(ours.resolvedOptions().pluralCategories) !==
          categories(theirs.resolvedOptions().pluralCategories)
        )
          mismatches.push(`${where}: categories`);
        for (const n of [...INTEGERS, ...NEGATIVES]) {
          const a = ours.select(n);
          const b = theirs.select(n);
          if (a !== b) mismatches.push(`${where} select(${n}): ${a} vs ${b}`);
        }
        for (const [x, y] of RANGES) {
          const a = ours.selectRange(x, y);
          const b = theirs.selectRange(x, y);
          if (a !== b)
            mismatches.push(`${where} selectRange(${x}, ${y}): ${a} vs ${b}`);
        }
      }
    }
    expect(report(mismatches)).toBe('');
  });

  it('rounding to integers: every rounding mode, fraction and significant digits', () => {
    const mismatches: string[] = [];
    // Only results that format as integers (formatjs's decimal operands are not a reference, see above).
    const formatsAsInteger = (options: Options, n: number) =>
      !formatNumericToString(
        digitOptions(options),
        toIntlMathematicalValue(n) as Extract<
          MathematicalValue,
          {kind: 'finite'}
        >,
      ).includes('.');
    const values = [
      0.4, 0.5, 0.6, 1.4, 1.5, 1.6, 2.5, 3.5, 10.5, 20.5, 101.5, -0.5, -1.5,
      -2.5, 14, 15, 25, 150, 1499, 1500, 2500,
    ];
    const optionSets: Options[] = [
      ...ROUNDING_MODES.map(roundingMode => ({
        maximumFractionDigits: 0,
        roundingMode,
      })),
      ...ROUNDING_MODES.map(roundingMode => ({
        maximumSignificantDigits: 1,
        roundingMode,
      })),
      {maximumSignificantDigits: 2},
    ];
    for (const locale of REPRESENTATIVE) {
      for (const type of TYPES) {
        for (const options of optionSets) {
          const ours = new PluralRulesLite(locale, {type, ...options});
          const theirs = new FormatjsPluralRules(locale, {
            type,
            localeMatcher: 'lookup',
            ...options,
          } as Intl.PluralRulesOptions);
          for (const n of values.filter(value =>
            formatsAsInteger(options, value),
          )) {
            const a = ours.select(n);
            const b = theirs.select(n);
            if (a !== b)
              mismatches.push(
                `${locale} ${type} ${JSON.stringify(options)} select(${n}): ${a} vs ${b}`,
              );
          }
        }
      }
    }
    expect(report(mismatches)).toBe('');
  });
});

describe("PluralRulesLite against the engine's ICU Intl.PluralRules (locales whose rules match the data)", () => {
  const sameRules = LOCALES.filter(locale => {
    let icuLocale: string;
    try {
      icuLocale = new NativePluralRules(locale).resolvedOptions().locale;
    } catch {
      return false;
    }
    if (icuLocale !== locale) return false;
    return TYPES.every(type => {
      const icu = new NativePluralRules(locale, {type});
      const ours = new PluralRulesLite(locale, {type});
      const categories = (list: unknown) =>
        [...(list as string[])].sort().join(',');
      if (
        categories(icu.resolvedOptions().pluralCategories) !==
        categories(ours.resolvedOptions().pluralCategories)
      )
        return false;
      return INTEGERS.every(n => icu.select(n) === ours.select(n));
    });
  });

  const covered = sameRules.filter(
    name => !DECIMAL_RANGE_DATA.has(name),
  ).length;
  const recorded = DECIMAL_COVERAGE[ICU_MAJOR];

  it('most locales have the same rules in the engine (the comparison below covers them)', () => {
    expect(sameRules.length).toBeGreaterThan(50);
    // The data's interval ranges are few and named; the decimal comparison covers every other locale.
    expect([...DECIMAL_RANGE_DATA].sort()).toEqual(DECIMAL_RANGE_LOCALES);
  });

  (recorded === undefined ? it.skip : it)(
    recorded === undefined
      ? `decimal coverage: unrecorded for ICU ${ICU_MAJOR} (${covered} locales; record it in DECIMAL_COVERAGE)`
      : `decimal coverage: the recorded ${recorded} locales for ICU ${ICU_MAJOR}`,
    () => {
      expect(covered).toBe(recorded);
    },
  );

  it("decimals and the digit options give ICU's categories", () => {
    const decimals: unknown[] = [
      ...range(0, 30).map(i => Number((i / 10).toFixed(1))),
      0.01,
      0.05,
      0.25,
      1.01,
      1.05,
      1.25,
      2.25,
      10.1,
      11.1,
      21.1,
      100.5,
      1000.5,
      0.001,
      1.001,
      -1.5,
      -0.5,
    ]; // Numbers only: engines differ on whether select reads a string exactly (strings are checked through NumberFormat below).
    const optionSets: Options[] = [
      {},
      {minimumFractionDigits: 1},
      {minimumFractionDigits: 2, maximumFractionDigits: 2},
      {maximumSignificantDigits: 2},
      {minimumSignificantDigits: 3},
    ];
    const mismatches: string[] = [];
    for (const locale of sameRules.filter(
      name => !DECIMAL_RANGE_DATA.has(name),
    )) {
      for (const type of TYPES) {
        for (const options of optionSets) {
          const icu = new NativePluralRules(locale, {
            type,
            ...options,
          } as Intl.PluralRulesOptions);
          const ours = new PluralRulesLite(locale, {type, ...options});
          for (const value of decimals) {
            const a = ours.select(value);
            const b = icu.select(value as number);
            if (a !== b)
              mismatches.push(
                `${locale} ${type} ${JSON.stringify(options)} select(${JSON.stringify(value)}): ${a} vs ICU ${b}`,
              );
          }
        }
      }
    }
    expect(report(mismatches)).toBe('');
  });

  it('resolvedOptions as ECMA-402 lists them: fraction and significant digits only when they apply', () => {
    expect(new PluralRulesLite('en').resolvedOptions()).toEqual({
      locale: 'en',
      type: 'cardinal',
      minimumIntegerDigits: 1,
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
      pluralCategories: ['one', 'other'],
      roundingIncrement: 1,
      roundingMode: 'halfExpand',
      roundingPriority: 'auto',
      trailingZeroDisplay: 'auto',
    });
    expect(
      new PluralRulesLite('en', {
        maximumSignificantDigits: 2,
      }).resolvedOptions(),
    ).toMatchObject({minimumSignificantDigits: 1, maximumSignificantDigits: 2});
    expect(
      new PluralRulesLite('en', {
        maximumSignificantDigits: 2,
      }).resolvedOptions(),
    ).not.toHaveProperty('minimumFractionDigits');
    expect(
      new PluralRulesLite('en', {
        roundingPriority: 'morePrecision',
        maximumFractionDigits: 1,
        maximumSignificantDigits: 2,
      }).resolvedOptions(),
    ).toMatchObject({
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
      minimumSignificantDigits: 1,
      maximumSignificantDigits: 2,
    });
    expect(
      new PluralRulesLite('ar').resolvedOptions().pluralCategories,
    ).toEqual(['zero', 'one', 'two', 'few', 'many', 'other']);
  });

  it('resolvedOptions: the same digit options as ICU reports, and the same errors for invalid ones', () => {
    const valid: Options[] = [
      {},
      {minimumIntegerDigits: 3},
      {minimumFractionDigits: 2},
      {maximumFractionDigits: 1},
      {minimumFractionDigits: 1, maximumFractionDigits: 4},
      {maximumSignificantDigits: 3},
      {minimumSignificantDigits: 2, maximumSignificantDigits: 4},
      {
        roundingPriority: 'morePrecision',
        maximumFractionDigits: 1,
        maximumSignificantDigits: 2,
      },
      {roundingPriority: 'lessPrecision'},
      {
        roundingIncrement: 5,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      },
      {
        roundingIncrement: 25,
        maximumFractionDigits: 2,
        minimumFractionDigits: 2,
      },
      {
        roundingMode: 'halfEven',
        trailingZeroDisplay: 'stripIfInteger',
        minimumFractionDigits: 2,
      },
      {type: 'ordinal', maximumSignificantDigits: 5},
    ];
    const keys = [
      'type',
      'minimumIntegerDigits',
      'minimumFractionDigits',
      'maximumFractionDigits',
      'minimumSignificantDigits',
      'maximumSignificantDigits',
      'roundingIncrement',
      'roundingMode',
      'roundingPriority',
      'trailingZeroDisplay',
    ];
    for (const options of valid) {
      const icu = new NativePluralRules(
        'en',
        options as Intl.PluralRulesOptions,
      ).resolvedOptions() as unknown as Record<string, unknown>;
      const ours = new PluralRulesLite('en', options).resolvedOptions();
      for (const key of keys.filter(name => name in icu))
        expect({options, key, value: ours[key]}).toEqual({
          options,
          key,
          value: icu[key],
        });
    }
    const invalid: Options[] = [
      {roundingIncrement: 3},
      {roundingIncrement: 5, maximumFractionDigits: 2},
      {roundingIncrement: 5, maximumSignificantDigits: 2},
      {minimumFractionDigits: 3, maximumFractionDigits: 1},
      {roundingMode: 'nearest'},
      {type: 'plural'},
      {minimumIntegerDigits: 0},
      {maximumSignificantDigits: 22},
      {localeMatcher: 'exact'},
    ];
    const errorOf = (make: () => unknown) => {
      try {
        make();
        return 'none';
      } catch (error) {
        return (error as Error).constructor.name;
      }
    };
    for (const options of invalid) {
      expect({
        options,
        error: errorOf(() => new PluralRulesLite('en', options)),
      }).toEqual({
        options,
        error: errorOf(
          () => new NativePluralRules('en', options as Intl.PluralRulesOptions),
        ),
      });
    }
  });

  it('supportedLocalesOf and locale matching as ICU does for tags with data', () => {
    const requested = ['ru-RU', 'zz', 'pt-BR', 'fr-CA-u-nu-latn', 'en'];
    expect(PluralRulesLite.supportedLocalesOf(requested)).toEqual(
      NativePluralRules.supportedLocalesOf(requested),
    );
    expect(
      new PluralRulesLite(['zz', 'ru-RU-u-nu-arab']).resolvedOptions().locale,
    ).toBe('ru');
    expect(new PluralRulesLite('zz').resolvedOptions().locale).toBe('en');
    expect(new PluralRulesLite('PT-pt').resolvedOptions().locale).toBe('pt-PT');
  });
});

describe("the formatted operand against the engine's ICU Intl.NumberFormat (en-US, no grouping)", () => {
  const values: unknown[] = [
    0,
    -0,
    0.5,
    1,
    1.5,
    2.5,
    -1.5,
    -2.5,
    0.125,
    1.005,
    1.25,
    1.35,
    2.675,
    9.995,
    99.5,
    999.5,
    1234.5678,
    0.0005,
    0.00049,
    1e21,
    1.5e-7,
    123456789.123,
    1e22,
    -0.4,
    0.95,
    19.99,
    5e-324,
    '1.005',
    '0.0001',
    '12345678901234567890.5',
    '-0.5',
    '1e3',
    '.5',
    '2.5000',
  ];
  const optionSets: Options[] = [
    {},
    {minimumFractionDigits: 2},
    {maximumFractionDigits: 0},
    {minimumFractionDigits: 1, maximumFractionDigits: 5},
    {maximumSignificantDigits: 1},
    {maximumSignificantDigits: 2},
    {maximumSignificantDigits: 3},
    {minimumSignificantDigits: 3, maximumSignificantDigits: 5},
    {
      roundingPriority: 'morePrecision',
      maximumFractionDigits: 1,
      maximumSignificantDigits: 2,
    },
    {
      roundingPriority: 'lessPrecision',
      maximumFractionDigits: 1,
      maximumSignificantDigits: 2,
    },
    {
      roundingPriority: 'morePrecision',
      minimumFractionDigits: 2,
      maximumSignificantDigits: 3,
    },
    {
      roundingPriority: 'lessPrecision',
      minimumFractionDigits: 2,
      maximumSignificantDigits: 3,
    },
    {trailingZeroDisplay: 'stripIfInteger', minimumFractionDigits: 2},
    {minimumIntegerDigits: 3},
    {roundingIncrement: 5, minimumFractionDigits: 2, maximumFractionDigits: 2},
    {roundingIncrement: 25, minimumFractionDigits: 2, maximumFractionDigits: 2},
    {roundingIncrement: 50, minimumFractionDigits: 1, maximumFractionDigits: 1},
    ...ROUNDING_MODES.flatMap(roundingMode => [
      {roundingMode, maximumFractionDigits: 0},
      {roundingMode, maximumFractionDigits: 2},
      {roundingMode, maximumSignificantDigits: 2},
      {
        roundingMode,
        roundingIncrement: 5,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      },
    ]),
  ];

  it('the same digits for every value and option set', () => {
    const mismatches: string[] = [];
    for (const options of optionSets) {
      const icu = new Intl.NumberFormat('en-US', {
        useGrouping: false,
        ...options,
      } as Intl.NumberFormatOptions);
      const digits = digitOptions(options);
      for (const value of values) {
        const mv = toIntlMathematicalValue(value);
        if (mv.kind !== 'finite')
          throw new Error(`not finite: ${String(value)}`);
        const ours = formatNumericToString(digits, mv);
        const theirs = icu.format(value as number).replace(/^-/, '');
        if (ours !== theirs)
          mismatches.push(
            `${JSON.stringify(options)} ${JSON.stringify(value)}: ${ours} vs ICU ${theirs}`,
          );
      }
    }
    expect(report(mismatches)).toBe('');
  });
});

describe("the class's own surface", () => {
  it('names, lengths and the tag ECMA-402 gives Intl.PluralRules', () => {
    expect(PluralRulesLite.name).toBe('PluralRules');
    expect(PluralRulesLite.length).toBe(0);
    expect(PluralRulesLite.supportedLocalesOf.length).toBe(1);
    expect(Object.prototype.toString.call(new PluralRulesLite('en'))).toBe(
      '[object Intl.PluralRules]',
    );
  });

  it('needs new, a PluralRules receiver, and two ends for a range', () => {
    expect(() => (PluralRulesLite as unknown as () => unknown)()).toThrow(
      TypeError,
    );
    const {select, resolvedOptions} = PluralRulesLite.prototype;
    expect(() => select.call({}, 1)).toThrow(TypeError);
    expect(() => resolvedOptions.call(new NativePluralRules('en'))).toThrow(
      TypeError,
    );
    const rules = new PluralRulesLite('en');
    expect(() => rules.selectRange(1, undefined)).toThrow(TypeError);
    expect(() => rules.selectRange(Number.NaN, 1)).toThrow(RangeError);
    expect(rules.selectRange(1, Number.POSITIVE_INFINITY)).toBe('other');
  });

  it("reads values with ToNumber as ECMA-402's PluralRules does: NaN and infinities are other, strings through Number, a BigInt throws", () => {
    const en = new PluralRulesLite('en');
    expect(en.select(Number.NaN)).toBe('other');
    expect(en.select(Number.NEGATIVE_INFINITY)).toBe('other');
    expect(en.select('1')).toBe('one');
    expect(en.select('abc')).toBe('other');
    expect(() => en.select(BigInt(1))).toThrow(TypeError);
    expect(() => en.selectRange(BigInt(1), 2)).toThrow(TypeError);
    expect(
      () => new PluralRulesLite('en', {minimumFractionDigits: BigInt(2)}),
    ).toThrow(TypeError);
    expect(new PluralRulesLite('ru').select('12345678901234567891')).toBe(
      new NativePluralRules('ru').select(
        '12345678901234567891' as unknown as number,
      ),
    );
    expect(en.select({valueOf: () => 1})).toBe('one');
    expect(
      new PluralRulesLite('en', {minimumFractionDigits: 1}).select('1'),
    ).toBe('other');
    expect(new PluralRulesLite('ru').select('21')).toBe('one');
    // A string is a Number first ('21.0' is 21); the digit options decide the visible fraction digits.
    expect(new PluralRulesLite('ru').select('21.0')).toBe('one');
    expect(
      new PluralRulesLite('ru', {minimumFractionDigits: 1}).select('21'),
    ).toBe('other');
    expect(en.select('1e999999999')).toBe('other');
    expect(() => en.select(Symbol('n'))).toThrow(TypeError);
  });
});

describe("the library's plural data against formatjs 6.3.1's (src/shell/plural-data)", () => {
  // Operand strings as the class hands them to the rules: whole, decimal (with trailing zeros), large and tiny.
  const OPERANDS = [
    ...range(0, 120).map(String),
    ...[1000, 1001, 10000, 100000, 1000000, 1000001, 2000000, 1e9].map(String),
    ...['0.0', '0.1', '0.5', '1.0', '1.00', '1.5', '2.0', '2.25', '3.5'],
    ...['5.0', '10.0', '11.1', '21.30', '100.01', '1000000.0', '0.001'],
  ];
  const EXPONENTS = [0, 1, 3, 6, 7];

  it('covers exactly the locales formatjs has', () => {
    expect([...OWN_DATA.keys()].sort()).toEqual(
      [...FORMATJS_DATA.keys()].sort(),
    );
  });

  it('the same categories, plural ranges and rules for every locale', () => {
    const mismatches: string[] = [];
    for (const [locale, theirs] of FORMATJS_DATA) {
      const ours = OWN_DATA.get(locale);
      if (!ours) {
        mismatches.push(`${locale}: no module`);
        continue;
      }
      if (JSON.stringify(ours.categories) !== JSON.stringify(theirs.categories))
        mismatches.push(`${locale}: categories`);
      if (
        JSON.stringify(ours.pluralRanges ?? {cardinal: {}, ordinal: {}}) !==
        JSON.stringify(theirs.pluralRanges ?? {cardinal: {}, ordinal: {}})
      )
        mismatches.push(`${locale}: plural ranges`);
      for (const operand of OPERANDS)
        for (const isOrdinal of [false, true])
          for (const exponent of EXPONENTS) {
            const a = ours.fn(operand, isOrdinal, exponent);
            const b = theirs.fn(operand, isOrdinal, exponent);
            if (a !== b)
              mismatches.push(
                `${locale} ${operand} ordinal=${isOrdinal} e=${exponent}: ${a} vs ${b}`,
              );
          }
    }
    expect(report(mismatches)).toBe('');
  });
});
