// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The JavaScript engine's Intl as Hermes ships it in the doc site's Release builds (measured with an on-device probe,
 * iOS simulator and Android emulator, 2026-11-06): no RelativeTimeFormat, PluralRules, ListFormat, Segmenter,
 * DisplayNames, Locale or supportedValuesOf; no formatRange / formatRangeToParts on NumberFormat or DateTimeFormat;
 * and on iOS no NumberFormat.prototype.formatToParts. Node's full-ICU Intl has all of them, so a library call that
 * assumes one passes Jest and aborts the app on device. `installHermesIntl()` removes them until the returned restore
 * runs; `describeWithHermesIntl` wraps a suite in it. NumberFormat, DateTimeFormat (with formatToParts), Collator,
 * getCanonicalLocales and toLocale* stay (both platforms have them).
 */

type Removal = {target: Record<string, unknown>; key: string};

function members(): Removal[] {
  const I = Intl as unknown as Record<string, unknown>;
  const proto = (name: string) =>
    (I[name] as {prototype: Record<string, unknown>}).prototype;
  return [
    ...[
      'RelativeTimeFormat',
      'PluralRules',
      'ListFormat',
      'Segmenter',
      'DisplayNames',
      'Locale',
      'supportedValuesOf',
    ].map(key => ({target: I, key})),
    {target: proto('NumberFormat'), key: 'formatToParts'},
    {target: proto('NumberFormat'), key: 'formatRange'},
    {target: proto('NumberFormat'), key: 'formatRangeToParts'},
    {target: proto('DateTimeFormat'), key: 'formatRange'},
    {target: proto('DateTimeFormat'), key: 'formatRangeToParts'},
  ];
}

/** The members `installHermesIntl` removes (`Intl.X` or `Intl.X.prototype.y`), for test names and the audit. */
export const HERMES_MISSING_INTL = [
  'RelativeTimeFormat',
  'PluralRules',
  'ListFormat',
  'Segmenter',
  'DisplayNames',
  'Locale',
  'supportedValuesOf',
  'NumberFormat.prototype.formatToParts (iOS)',
  'NumberFormat.prototype.formatRange',
  'NumberFormat.prototype.formatRangeToParts',
  'DateTimeFormat.prototype.formatRange',
  'DateTimeFormat.prototype.formatRangeToParts',
] as const;

/** Removes the members Hermes lacks; returns a restore function. */
export function installHermesIntl(): () => void {
  const saved = members().map(({target, key}) => ({
    target,
    key,
    descriptor: Object.getOwnPropertyDescriptor(target, key),
  }));
  for (const {target, key} of saved) {
    Object.defineProperty(target, key, {
      value: undefined,
      configurable: true,
      writable: true,
      enumerable: false,
    });
  }
  return () => {
    for (const {target, key, descriptor} of saved) {
      if (descriptor) {
        Object.defineProperty(target, key, descriptor);
      } else {
        delete target[key];
      }
    }
  };
}

/** A describe block whose tests run with Hermes's Intl (installed before each test, restored after). */
export function describeWithHermesIntl(name: string, body: () => void): void {
  describe(`${name} (Hermes Intl)`, () => {
    let restore: () => void = () => undefined;
    beforeEach(() => {
      restore = installHermesIntl();
    });
    afterEach(() => restore());
    body();
  });
}
