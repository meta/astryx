// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/i18n/internal/pluralRulesLite.ts
 * @input CLDR plural data registered (`__addLocaleData`) by the package's generated plural-data modules
 *   (`src/shell/plural-data/*`, written by `scripts/generate-plural-data.mjs`)
 * @output `PluralRulesLite`: an `Intl.PluralRules` (ECMA-402) for an engine that has none, with no dependency
 * @position The library installs this class as `Intl.PluralRules` where the engine has none (Hermes in React Native
 *   0.88, desktop Hermes; `../pluralRules.ts`). It replaces the code of `@formatjs/intl-pluralrules`,
 *   whose dependencies (`@formatjs/ecma402-abstract`, `intl-localematcher`, `bigdecimal`) Metro bundles whole for want
 *   of tree shaking (about 110 KB minified in every app); its CLDR data is copied into the package's generated
 *   plural-data modules (`src/shell/plural-data/*`, `scripts/generate-plural-data.mjs`), which call
 *   `Intl.PluralRules.__addLocaleData` and so register with this class.
 *   What it implements, as ECMA-402 specifies it: the constructor's options (`type`, `localeMatcher`, the digit options
 *   of SetNumberFormatDigitOptions: `minimumIntegerDigits`, fraction and significant digits, `roundingIncrement`, all
 *   nine `roundingMode`s, `roundingPriority`, `trailingZeroDisplay`), `select`, `selectRange` (CLDR plural ranges),
 *   `resolvedOptions` and `supportedLocalesOf`. `select` and `selectRange` read their arguments with ToNumber, as
 *   ECMA-402's PluralRules does (a BigInt or a Symbol throws a TypeError; a string goes through Number), and a Number is
 *   taken as its shortest round-trip decimal (as ICU does: 1.005 rounds to 1.01); the rounding is on BigInt digits, so
 *   no precision is lost before the rules see the formatted string. Locales are matched with the lookup algorithm (BCP 47 truncation),
 *   which is also what `best fit` does here: Hermes has no `Intl.Locale` for anything finer. The default locale is `en`
 *   (the library's catalog language) when its data is registered.
 *   The rules themselves are the data's: formatjs 6.3.1's data compiles a CLDR range on `n` (`n = 0..1`, `n % 10 =
 *   2..4`) as an interval, so in the 28 locales that use one (listed in docs/README-internal.md, "Numbers and plurals")
 *   a decimal inside the range gets that range's category where CLDR gives another. Whole numbers, which every count the
 *   library formats is, are unaffected.
 *   Verified in Jest against formatjs's class (integer operands, every CLDR locale) and against the engine's own ICU
 *   (`Intl.PluralRules` and `Intl.NumberFormat`: decimals, every option and rounding mode): pluralRulesLite.test.ts.
 */

export type LitePluralCategory =
  'zero' | 'one' | 'two' | 'few' | 'many' | 'other';
type PluralType = 'cardinal' | 'ordinal';

/** One locale's data as the package's generated plural-data modules (`src/shell/plural-data/*`) register it. */
export interface PluralLocaleData {
  readonly categories: {
    readonly cardinal: readonly string[];
    readonly ordinal: readonly string[];
  };
  /** The CLDR rules: the formatted, unsigned decimal string, ordinal or not, and the compact exponent (0 here). */
  readonly fn: (
    value: string,
    isOrdinal?: boolean,
    exponent?: number,
  ) => string;
  readonly pluralRanges?: {
    readonly cardinal?: Readonly<Record<string, string>>;
    readonly ordinal?: Readonly<Record<string, string>>;
  };
}

const CATEGORY_ORDER: readonly LitePluralCategory[] = [
  'zero',
  'one',
  'two',
  'few',
  'many',
  'other',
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
] as const;
type RoundingMode = (typeof ROUNDING_MODES)[number];
const ROUNDING_INCREMENTS = [
  1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000,
];
type RoundingPriority = 'auto' | 'morePrecision' | 'lessPrecision';
type RoundingType =
  'fractionDigits' | 'significantDigits' | 'morePrecision' | 'lessPrecision';
type TrailingZeroDisplay = 'auto' | 'stripIfInteger';
/** ECMA-402's unsigned rounding modes: toward zero, toward infinity, and the three ways to break a tie. */
type UnsignedRoundingMode =
  'zero' | 'infinity' | 'half-zero' | 'half-infinity' | 'half-even';

/** The digit options SetNumberFormatDigitOptions resolves (the internal slots a NumberFormat would carry). */
export interface DigitOptions {
  readonly minimumIntegerDigits: number;
  readonly minimumFractionDigits?: number;
  readonly maximumFractionDigits?: number;
  readonly minimumSignificantDigits?: number;
  readonly maximumSignificantDigits?: number;
  readonly roundingIncrement: number;
  readonly roundingMode: RoundingMode;
  readonly roundingPriority: RoundingPriority;
  readonly roundingType: RoundingType;
  readonly trailingZeroDisplay: TrailingZeroDisplay;
}

interface Slots extends DigitOptions {
  readonly locale: string;
  readonly type: PluralType;
}

// --- Exact decimals --------------------------------------------------------------------------------------------------

const ZERO = BigInt(0);
const ONE = BigInt(1);
const TWO = BigInt(2);
const TEN = BigInt(10);

/** A non-negative decimal: `mantissa × 10^exponent`. */
interface Decimal {
  readonly mantissa: bigint;
  readonly exponent: number;
}

/** A mathematical value (ToIntlMathematicalValue): not-a-number, ±infinity, or a signed finite decimal (−0 kept). */
export type MathematicalValue =
  | {readonly kind: 'nan'}
  | {readonly kind: 'infinity'; readonly negative: boolean}
  | {
      readonly kind: 'finite';
      readonly negative: boolean;
      readonly value: Decimal;
    };

const NAN: MathematicalValue = {kind: 'nan'};

const POWERS: bigint[] = [ONE];

/** 10^n (n ≥ 0), by multiplication: Babel may compile `**` to Math.pow, which takes no BigInt. */
function pow10(n: number): bigint {
  for (let i = POWERS.length; i <= n; i++) POWERS.push(POWERS[i - 1]! * TEN);
  return POWERS[n]!;
}

function digitCount(n: bigint): number {
  return n.toString().length;
}

const DECIMAL_LITERAL = /^([+-])?(?:(\d+)\.?(\d*)|\.(\d+))(?:[eE]([+-]?\d+))?$/;
/**
 * The largest decimal exponent read exactly. Beyond it a string is read as a Number (±Infinity or ±0): its exact value
 * would need as many digits as the exponent says before any rule ran, and no plural rule reads past 10^21 anyway.
 */
const MAX_EXACT_EXPONENT = 1000;

/** A decimal literal's value, exactly; null when the text is not one, or its exponent is past MAX_EXACT_EXPONENT. */
function parseDecimal(
  text: string,
): {negative: boolean; value: Decimal} | null {
  const match = DECIMAL_LITERAL.exec(text);
  if (!match) return null;
  const whole = match[2] ?? '';
  const fraction = match[3] ?? match[4] ?? '';
  const mantissa = BigInt(`${whole}${fraction}` || '0');
  const exponent = Number(match[5] ?? 0) - fraction.length;
  const magnitude = mantissa === ZERO ? 0 : exponent + digitCount(mantissa);
  if (
    Math.abs(magnitude) > MAX_EXACT_EXPONENT ||
    Math.abs(exponent) > MAX_EXACT_EXPONENT * 2
  )
    return null;
  return {negative: match[1] === '-', value: {mantissa, exponent}};
}

function finite(negative: boolean, value: Decimal): MathematicalValue {
  return {kind: 'finite', negative, value};
}

/** A Number's mathematical value as its shortest round-trip decimal (`String(x)`), the reading ICU and formatjs use. */
function fromNumber(x: number): MathematicalValue {
  if (Number.isNaN(x)) return NAN;
  if (!Number.isFinite(x)) return {kind: 'infinity', negative: x < 0};
  const negative = x < 0 || Object.is(x, -0);
  return finite(negative, parseDecimal(String(Math.abs(x)))!.value);
}

/** ECMA-402's StringIntlMV: a StringNumericLiteral, decimal ones exactly; anything else is not-a-number. */
function fromString(text: string): MathematicalValue {
  const literal = text.trim();
  if (literal === '') return finite(false, {mantissa: ZERO, exponent: 0});
  const infinity = /^([+-])?Infinity$/.exec(literal);
  if (infinity) return {kind: 'infinity', negative: infinity[1] === '-'};
  if (/^0[xX][0-9a-fA-F]+$|^0[oO][0-7]+$|^0[bB][01]+$/.test(literal))
    return finite(false, {mantissa: BigInt(literal), exponent: 0});
  const decimal = parseDecimal(literal);
  if (decimal) return finite(decimal.negative, decimal.value);
  return DECIMAL_LITERAL.test(literal) ? fromNumber(Number(literal)) : NAN;
}

/** ToPrimitive with hint number. */
function toPrimitive(value: unknown): unknown {
  if (
    value === null ||
    (typeof value !== 'object' && typeof value !== 'function')
  )
    return value;
  const object = value as Record<PropertyKey, unknown>;
  const exotic = object[Symbol.toPrimitive];
  if (exotic !== undefined && exotic !== null) {
    if (typeof exotic !== 'function')
      throw new TypeError('Symbol.toPrimitive is not a function');
    const result: unknown = exotic.call(value, 'number');
    if (
      result !== null &&
      (typeof result === 'object' || typeof result === 'function')
    )
      throw new TypeError('Cannot convert object to primitive value');
    return result;
  }
  for (const name of ['valueOf', 'toString']) {
    const method = object[name];
    if (typeof method === 'function') {
      const result: unknown = method.call(value);
      if (
        result === null ||
        (typeof result !== 'object' && typeof result !== 'function')
      )
        return result;
    }
  }
  throw new TypeError('Cannot convert object to primitive value');
}

/** ECMA-402's ToNumber, then the Number's mathematical value: what PluralRules' `select` and `selectRange` read. */
function toNumberValue(value: unknown): MathematicalValue {
  return fromNumber(+(value as number)); // unary plus is ToNumber: a BigInt or a Symbol throws a TypeError
}

/** ECMA-402's ToIntlMathematicalValue (NumberFormat's reading: strings and BigInts exactly), for the formatted-string checks. */
export function toIntlMathematicalValue(value: unknown): MathematicalValue {
  const primitive = toPrimitive(value);
  if (typeof primitive === 'bigint')
    return finite(primitive < ZERO, {
      mantissa: primitive < ZERO ? -primitive : primitive,
      exponent: 0,
    });
  if (typeof primitive === 'string') return fromString(primitive);
  return fromNumber(Number(primitive));
}

// --- FormatNumericToString -------------------------------------------------------------------------------------------

function unsignedRoundingMode(
  mode: RoundingMode,
  negative: boolean,
): UnsignedRoundingMode {
  switch (mode) {
    case 'ceil':
      return negative ? 'zero' : 'infinity';
    case 'floor':
      return negative ? 'infinity' : 'zero';
    case 'expand':
      return 'infinity';
    case 'trunc':
      return 'zero';
    case 'halfCeil':
      return negative ? 'half-zero' : 'half-infinity';
    case 'halfFloor':
      return negative ? 'half-infinity' : 'half-zero';
    case 'halfExpand':
      return 'half-infinity';
    case 'halfTrunc':
      return 'half-zero';
    case 'halfEven':
      return 'half-even';
  }
}

/**
 * ApplyUnsignedRoundingMode for a value strictly between two candidates `low` and `high` (in units where they are
 * whole): `below` and `above` are its distances to them, scaled alike; `lowIsEven` is whether `low` is the even one.
 * True picks `high`.
 */
function roundsUp(
  mode: UnsignedRoundingMode,
  below: bigint,
  above: bigint,
  lowIsEven: boolean,
): boolean {
  if (mode === 'zero') return false;
  if (mode === 'infinity') return true;
  if (below < above) return false;
  if (above < below) return true;
  if (mode === 'half-zero') return false;
  if (mode === 'half-infinity') return true;
  return !lowIsEven;
}

interface RawResult {
  readonly formattedString: string;
  readonly isInteger: boolean;
  readonly isZero: boolean;
  readonly integerDigitsCount: number;
  readonly roundingMagnitude: number;
}

function trimFractionZeros(text: string, cut: number): string {
  let out = text;
  let remaining = cut;
  while (remaining > 0 && out.endsWith('0')) {
    // slice-ok: a formatted number's fraction digits (at most 100), not a document
    out = out.slice(0, -1);
    remaining--;
  }
  return out.endsWith('.') ? out.slice(0, -1) : out;
}

/** ECMA-402's ToRawFixed: `x` rounded to `maxFraction` digits in steps of `increment`, shown with at least `minFraction`. */
function toRawFixed(
  x: Decimal,
  minFraction: number,
  maxFraction: number,
  increment: number,
  mode: UnsignedRoundingMode,
): RawResult {
  const f = maxFraction;
  // x in units of 10^-f is numerator / denominator.
  const shift = x.exponent + f;
  const numerator = shift >= 0 ? x.mantissa * pow10(shift) : x.mantissa;
  const denominator = shift >= 0 ? ONE : pow10(-shift);
  const step = BigInt(increment);
  const span = denominator * step;
  const low = (numerator / span) * step;
  const remainder = numerator - low * denominator;
  let n = low;
  if (remainder !== ZERO) {
    const high = low + step;
    if (
      roundsUp(
        mode,
        remainder,
        high * denominator - numerator,
        (low / step) % TWO === ZERO,
      )
    )
      n = high;
  }
  let m = n === ZERO ? '0' : n.toString();
  let integerDigitsCount: number;
  if (f !== 0) {
    let k = m.length;
    if (k <= f) {
      m = '0'.repeat(f - k + 1) + m;
      k = f + 1;
    }
    const a = m.slice(0, k - f);
    m = `${a}.${m.slice(k - f)}`;
    integerDigitsCount = a.length;
  } else {
    integerDigitsCount = m.length;
  }
  return {
    formattedString: trimFractionZeros(m, maxFraction - minFraction),
    isInteger: n % pow10(f) === ZERO,
    isZero: n === ZERO,
    integerDigitsCount,
    roundingMagnitude: -f,
  };
}

/** ECMA-402's ToRawPrecision: `x` rounded to `maxPrecision` significant digits, shown with at least `minPrecision`. */
function toRawPrecision(
  x: Decimal,
  minPrecision: number,
  maxPrecision: number,
  mode: UnsignedRoundingMode,
): RawResult {
  const p = maxPrecision;
  let m: string;
  let e: number;
  let isInteger: boolean;
  let isZero = false;
  if (x.mantissa === ZERO) {
    m = '0'.repeat(p);
    e = 0;
    isInteger = true;
    isZero = true;
  } else {
    const k = digitCount(x.mantissa);
    const magnitude = k - 1 + x.exponent;
    let n: bigint;
    e = magnitude;
    if (p >= k) {
      n = x.mantissa * pow10(p - k);
    } else {
      const denominator = pow10(k - p);
      const low = x.mantissa / denominator;
      const remainder = x.mantissa - low * denominator;
      n = low;
      if (
        remainder !== ZERO &&
        roundsUp(mode, remainder, denominator - remainder, low % TWO === ZERO)
      )
        n = low + ONE;
      if (n === pow10(p)) {
        n = pow10(p - 1);
        e = magnitude + 1;
      }
    }
    m = n.toString();
    const scale = e - p + 1;
    isInteger = scale >= 0 || n % pow10(-scale) === ZERO;
  }
  let integerDigitsCount: number;
  if (e >= p - 1) {
    m += '0'.repeat(e - p + 1);
    integerDigitsCount = e + 1;
  } else if (e >= 0) {
    m = `${m.slice(0, e + 1)}.${m.slice(e + 1)}`;
    integerDigitsCount = e + 1;
  } else {
    m = `0.${'0'.repeat(-e - 1)}${m}`;
    integerDigitsCount = 1;
  }
  if (m.includes('.') && maxPrecision > minPrecision)
    m = trimFractionZeros(m, maxPrecision - minPrecision);
  return {
    formattedString: m,
    isInteger,
    isZero,
    integerDigitsCount,
    roundingMagnitude: e - p + 1,
  };
}

/** ECMA-402's FormatNumericToString for a finite value: the unsigned digit string the plural rules read. */
export function formatNumericToString(
  options: DigitOptions,
  value: Extract<MathematicalValue, {kind: 'finite'}>,
): string {
  const x = value.value;
  const mode = unsignedRoundingMode(
    options.roundingMode,
    value.negative && x.mantissa !== ZERO,
  );
  const precision = () =>
    toRawPrecision(
      x,
      options.minimumSignificantDigits!,
      options.maximumSignificantDigits!,
      mode,
    );
  const fixed = () =>
    toRawFixed(
      x,
      options.minimumFractionDigits!,
      options.maximumFractionDigits!,
      options.roundingIncrement,
      mode,
    );
  let result: RawResult;
  if (options.roundingType === 'significantDigits') result = precision();
  else if (options.roundingType === 'fractionDigits') result = fixed();
  else {
    const sResult = precision();
    const fResult = fixed();
    const fixedIsMorePrecise =
      fResult.roundingMagnitude < sResult.roundingMagnitude;
    if (options.roundingType === 'morePrecision')
      result = fixedIsMorePrecise ? fResult : sResult;
    else result = fixedIsMorePrecise ? sResult : fResult;
  }
  let text = result.formattedString;
  if (options.trailingZeroDisplay === 'stripIfInteger' && result.isInteger) {
    const point = text.indexOf('.');
    if (point > -1) text = text.slice(0, point);
  }
  if (result.integerDigitsCount < options.minimumIntegerDigits)
    text =
      '0'.repeat(options.minimumIntegerDigits - result.integerDigitsCount) +
      text;
  return text;
}

// --- Options -------------------------------------------------------------------------------------------------------

function getOption<T extends string>(
  options: Record<string, unknown>,
  property: string,
  values: readonly T[],
  fallback: T,
): T {
  const value = options[property];
  if (value === undefined) return fallback;
  const text = `${value as string}`; // ToString: a Symbol throws
  if (!(values as readonly string[]).includes(text))
    throw new RangeError(
      `${text} is not a valid value for the ${property} option (${values.join(', ')})`,
    );
  return text as T;
}

function defaultNumberOption<T extends number | undefined>(
  value: unknown,
  minimum: number,
  maximum: number,
  fallback: T,
): number | T {
  if (value === undefined) return fallback;
  const number = +(value as number); // ToNumber: a BigInt option throws a TypeError
  if (Number.isNaN(number) || number < minimum || number > maximum)
    throw new RangeError(
      `${String(value)} is out of range (${minimum} to ${maximum})`,
    );
  return Math.floor(number);
}

/** ECMA-402's SetNumberFormatDigitOptions with PluralRules' defaults (fraction digits 0 to 3, standard notation). */
export function digitOptions(options: Record<string, unknown>): DigitOptions {
  const mnfdDefault = 0;
  let mxfdDefault = 3;
  const minimumIntegerDigits = defaultNumberOption(
    options.minimumIntegerDigits,
    1,
    21,
    1,
  );
  let mnfd: unknown = options.minimumFractionDigits;
  let mxfd: unknown = options.maximumFractionDigits;
  const mnsd: unknown = options.minimumSignificantDigits;
  const mxsd: unknown = options.maximumSignificantDigits;
  const roundingIncrement = defaultNumberOption(
    options.roundingIncrement,
    1,
    5000,
    1,
  );
  if (!ROUNDING_INCREMENTS.includes(roundingIncrement))
    throw new RangeError(
      `${roundingIncrement} is not a valid roundingIncrement (${ROUNDING_INCREMENTS.join(', ')})`,
    );
  const roundingMode = getOption(
    options,
    'roundingMode',
    ROUNDING_MODES,
    'halfExpand',
  );
  const roundingPriority = getOption<RoundingPriority>(
    options,
    'roundingPriority',
    ['auto', 'morePrecision', 'lessPrecision'],
    'auto',
  );
  const trailingZeroDisplay = getOption<TrailingZeroDisplay>(
    options,
    'trailingZeroDisplay',
    ['auto', 'stripIfInteger'],
    'auto',
  );
  if (roundingIncrement !== 1) mxfdDefault = mnfdDefault;
  const hasSd = mnsd !== undefined || mxsd !== undefined;
  const hasFd = mnfd !== undefined || mxfd !== undefined;
  let needSd = true;
  let needFd = true;
  if (roundingPriority === 'auto') {
    needSd = hasSd;
    if (hasSd) needFd = false;
  }
  let minimumSignificantDigits: number | undefined;
  let maximumSignificantDigits: number | undefined;
  let minimumFractionDigits: number | undefined;
  let maximumFractionDigits: number | undefined;
  if (needSd) {
    if (hasSd) {
      minimumSignificantDigits = defaultNumberOption(mnsd, 1, 21, 1);
      maximumSignificantDigits = defaultNumberOption(
        mxsd,
        minimumSignificantDigits,
        21,
        21,
      );
    } else {
      minimumSignificantDigits = 1;
      maximumSignificantDigits = 21;
    }
  }
  if (needFd) {
    if (hasFd) {
      mnfd = defaultNumberOption(mnfd, 0, 100, undefined);
      mxfd = defaultNumberOption(mxfd, 0, 100, undefined);
      if (mnfd === undefined) mnfd = Math.min(mnfdDefault, mxfd as number);
      else if (mxfd === undefined) mxfd = Math.max(mxfdDefault, mnfd as number);
      else if ((mnfd as number) > (mxfd as number))
        throw new RangeError(
          `minimumFractionDigits ${String(mnfd)} is greater than maximumFractionDigits ${String(mxfd)}`,
        );
      minimumFractionDigits = mnfd as number;
      maximumFractionDigits = mxfd as number;
    } else {
      minimumFractionDigits = mnfdDefault;
      maximumFractionDigits = mxfdDefault;
    }
  }
  const roundingType: RoundingType =
    roundingPriority === 'morePrecision'
      ? 'morePrecision'
      : roundingPriority === 'lessPrecision'
        ? 'lessPrecision'
        : hasSd
          ? 'significantDigits'
          : 'fractionDigits';
  if (roundingIncrement !== 1) {
    if (roundingType !== 'fractionDigits')
      throw new TypeError(
        'roundingIncrement needs fraction digits rounding (no significant digits, roundingPriority auto)',
      );
    if (maximumFractionDigits !== minimumFractionDigits)
      throw new RangeError(
        'with roundingIncrement, maximumFractionDigits must equal minimumFractionDigits',
      );
  }
  return {
    minimumIntegerDigits,
    ...(minimumFractionDigits !== undefined
      ? {minimumFractionDigits, maximumFractionDigits: maximumFractionDigits!}
      : null),
    ...(minimumSignificantDigits !== undefined
      ? {
          minimumSignificantDigits,
          maximumSignificantDigits: maximumSignificantDigits!,
        }
      : null),
    roundingIncrement,
    roundingMode,
    roundingPriority,
    roundingType,
    trailingZeroDisplay,
  };
}

// --- Locales and data ------------------------------------------------------------------------------------------------

const LOCALE_DATA = new Map<string, PluralLocaleData>();
const AVAILABLE = new Map<string, string>(); // lower case → the registered tag
const DEFAULT_LOCALE = 'en';

function canonicalizeLocaleList(locales: unknown): string[] {
  const canonical = (
    Intl as unknown as {getCanonicalLocales?: (locales: unknown) => string[]}
  ).getCanonicalLocales;
  if (typeof canonical === 'function') return canonical(locales);
  if (locales === undefined) return [];
  const list =
    typeof locales === 'string'
      ? [locales]
      : Array.from(locales as ArrayLike<unknown>, String);
  return [...new Set(list)];
}

/** BestAvailableLocale: the requested tag, then shorter by subtags (a single-letter subtag goes with the one after it). */
function bestAvailableLocale(tag: string): string | undefined {
  let candidate = tag.toLowerCase();
  while (true) {
    const found = AVAILABLE.get(candidate);
    if (found !== undefined) return found;
    let cut = candidate.lastIndexOf('-');
    if (cut < 0) return undefined;
    if (cut >= 2 && candidate[cut - 2] === '-') cut -= 2;
    // slice-ok: a locale tag's subtags, each shorter candidate a map key
    candidate = candidate.slice(0, cut);
  }
}

function withoutUnicodeExtension(tag: string): string {
  return tag.replace(/-u(?:-[a-z0-9]{2,8})+/i, '');
}

function resolveLocale(requested: readonly string[]): string {
  for (const tag of requested) {
    const found = bestAvailableLocale(withoutUnicodeExtension(tag));
    if (found !== undefined) return found;
  }
  return (
    AVAILABLE.get(DEFAULT_LOCALE) ??
    AVAILABLE.values().next().value ??
    DEFAULT_LOCALE
  );
}

function coerceOptions(options: unknown): Record<string, unknown> {
  if (options === undefined)
    return Object.create(null) as Record<string, unknown>;
  if (options === null)
    throw new TypeError('options must be an object or undefined');
  return Object(options) as Record<string, unknown>;
}

// --- The class -------------------------------------------------------------------------------------------------------

const SLOTS = new WeakMap<object, Slots>();

function slotsOf(receiver: unknown, method: string): Slots {
  const slots =
    typeof receiver === 'object' && receiver !== null
      ? SLOTS.get(receiver)
      : undefined;
  if (!slots)
    throw new TypeError(
      `Method Intl.PluralRules.prototype.${method} called on incompatible receiver`,
    );
  return slots;
}

function dataOf(slots: Slots): PluralLocaleData {
  const data = LOCALE_DATA.get(slots.locale);
  if (!data)
    throw new RangeError(`no plural rules registered for ${slots.locale}`);
  return data;
}

function resolvePlural(
  slots: Slots,
  value: MathematicalValue,
): {category: LitePluralCategory; formattedString: string} {
  if (value.kind !== 'finite')
    return {
      category: 'other',
      formattedString: value.kind === 'nan' ? 'NaN' : 'Infinity',
    };
  const formattedString = formatNumericToString(slots, value);
  return {
    category: dataOf(slots).fn(
      formattedString,
      slots.type === 'ordinal',
      0,
    ) as LitePluralCategory,
    formattedString,
  };
}

export class PluralRulesLite {
  constructor(locales?: string | readonly string[], options?: object) {
    const requested = canonicalizeLocaleList(locales);
    const coerced = coerceOptions(options);
    getOption(coerced, 'localeMatcher', ['lookup', 'best fit'], 'best fit');
    const type = getOption<PluralType>(
      coerced,
      'type',
      ['cardinal', 'ordinal'],
      'cardinal',
    );
    const digits = digitOptions(coerced);
    SLOTS.set(this, {...digits, type, locale: resolveLocale(requested)});
  }

  select(value: unknown): LitePluralCategory {
    const slots = slotsOf(this, 'select');
    return resolvePlural(slots, toNumberValue(value)).category;
  }

  selectRange(start: unknown, end: unknown): LitePluralCategory {
    const slots = slotsOf(this, 'selectRange');
    if (start === undefined || end === undefined)
      throw new TypeError('selectRange needs a start and an end');
    const x = toNumberValue(start);
    const y = toNumberValue(end);
    if (x.kind === 'nan' || y.kind === 'nan')
      throw new RangeError('selectRange: start and end must not be NaN');
    const xp = resolvePlural(slots, x);
    const yp = resolvePlural(slots, y);
    if (xp.formattedString === yp.formattedString) return xp.category;
    const ranges = dataOf(slots).pluralRanges?.[slots.type];
    return (
      (ranges?.[`${xp.category}_${yp.category}`] as
        LitePluralCategory | undefined) ?? yp.category
    );
  }

  resolvedOptions(): Record<string, unknown> {
    const slots = slotsOf(this, 'resolvedOptions');
    const categories = dataOf(slots).categories[slots.type];
    const out: Record<string, unknown> = {
      locale: slots.locale,
      type: slots.type,
      minimumIntegerDigits: slots.minimumIntegerDigits,
    };
    if (slots.minimumFractionDigits !== undefined) {
      out.minimumFractionDigits = slots.minimumFractionDigits;
      out.maximumFractionDigits = slots.maximumFractionDigits;
    }
    if (slots.minimumSignificantDigits !== undefined) {
      out.minimumSignificantDigits = slots.minimumSignificantDigits;
      out.maximumSignificantDigits = slots.maximumSignificantDigits;
    }
    out.pluralCategories = CATEGORY_ORDER.filter(category =>
      categories.includes(category),
    );
    out.roundingIncrement = slots.roundingIncrement;
    out.roundingMode = slots.roundingMode;
    out.roundingPriority = slots.roundingPriority;
    out.trailingZeroDisplay = slots.trailingZeroDisplay;
    return out;
  }

  /** The requested locales (canonicalized) that have plural rules here, matched by lookup. */
  static supportedLocalesOf(
    locales?: string | readonly string[],
    options?: {localeMatcher?: string},
  ): string[] {
    const requested = canonicalizeLocaleList(locales);
    getOption(
      coerceOptions(options),
      'localeMatcher',
      ['lookup', 'best fit'],
      'best fit',
    );
    return requested.filter(
      tag => bestAvailableLocale(withoutUnicodeExtension(tag)) !== undefined,
    );
  }

  /** The registration hook the CLDR data modules call (`Intl.PluralRules.__addLocaleData({data, locale})`). */
  static __addLocaleData(
    ...entries: ReadonlyArray<{
      readonly data: PluralLocaleData;
      readonly locale: string;
    }>
  ): void {
    for (const {data, locale} of entries) {
      LOCALE_DATA.set(locale, data);
      AVAILABLE.set(locale.toLowerCase(), locale);
    }
  }

  /** Marks the class as a polyfill (formatjs's convention, which feature checks read). */
  static readonly polyfilled = true;
}

try {
  Object.defineProperty(PluralRulesLite.prototype, Symbol.toStringTag, {
    value: 'Intl.PluralRules',
    writable: false,
    enumerable: false,
    configurable: true,
  });
  Object.defineProperty(PluralRulesLite, 'name', {
    value: 'PluralRules',
    writable: false,
    enumerable: false,
    configurable: true,
  });
  Object.defineProperty(PluralRulesLite, 'length', {
    value: 0,
    writable: false,
    enumerable: false,
    configurable: true,
  });
  Object.defineProperty(PluralRulesLite.supportedLocalesOf, 'length', {
    value: 1,
    writable: false,
    enumerable: false,
    configurable: true,
  });
} catch {
  // A frozen environment keeps the defaults; nothing depends on these.
}
