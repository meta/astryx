// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs internationalization/i18n-quick-start`: wrap your app in
 * a provider, load a locale catalog, and swap languages at runtime.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */

export const docs = {
  type: 'generic',
  name: 'i18n-quick-start',
  title: 'Quick Start',
  placement: {parent: 'namespace:internationalization', slot: 'guides', order: 10},
  category: 'guide',
  description:
    'Wrap your app in InternationalizationProvider, load a locale catalog, and swap languages at runtime.',
  keywords: [
    'InternationalizationProvider',
    'quick start',
    'language swap',
  ],

  sections: [
    {
      title: 'Quick Start',
      content: [
        {
          type: 'prose',
          text: 'Internationalization ships with `@astryxdesign/core`. There is nothing to install. Wrap your app in `<InternationalizationProvider>` and set the active `locale`; astryx components pick up localized strings from that provider.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Wrap your app',
          code: `import {InternationalizationProvider} from '@astryxdesign/core/i18n';

function App() {
  return (
    <InternationalizationProvider locale="en">
      <YourApp />
    </InternationalizationProvider>
  );
}`,
        },
        {
          type: 'prose',
          text: 'The provider always has the built-in English catalog. Pass additional catalogs through `messages` when you enable another locale.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Load an astryx locale catalog',
          code: `import {InternationalizationProvider} from '@astryxdesign/core/i18n';
import frFR from '@astryxdesign/core/locales/fr-FR.generated.js';

<InternationalizationProvider
  locale="fr-FR"
  messages={{'fr-FR': frFR}}>
  <App />
</InternationalizationProvider>;`,
        },
        {
          type: 'prose',
          text: 'Astryx ships English and first-party translations for supported locales. Compact runtime modules from `@astryxdesign/core/locales/*.generated.js` contain only the messages apps need; the existing `@astryxdesign/core/locales/*.json` files retain translator context. Until a locale is available, apps can pass a local catalog in either shape. Missing keys fall back through the locale chain to English (for example, `pt-BR` walks to `pt`, then to shipped `en`).',
        },
        {
          type: 'prose',
          text: 'Locale catalogs only affect astryx strings. Your app can continue using its own i18n system for product copy.',
        },
      ],
    },
    {
      title: 'Runtime language swap',
      content: [
        {
          type: 'prose',
          text: 'Re-render `<InternationalizationProvider>` with a new `locale` prop and every astryx string updates live. No reload, no separate API call.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Toggle between locales',
          code: `const [locale, setLocale] = useState<'en' | 'fr'>('en');

<InternationalizationProvider locale={locale} messages={{fr}}>
  <Button
    label={locale === 'en' ? 'Français' : 'English'}
    onClick={() => setLocale(l => (l === 'en' ? 'fr' : 'en'))}
  />
  <App />
</InternationalizationProvider>;`,
        },
        {
          type: 'prose',
          text: "Persisting the user's choice (localStorage, cookie, URL segment, account setting) is up to the consumer. Astryx reads whatever `locale` you pass in.",
        },
      ],
    },
    {
      title: 'Locales your browser does not cover',
      content: [
        {
          type: 'prose',
          text: "Astryx formats numbers, dates, times, relative times, lists and display names, reads typed dates, and sorts with the browser's `Intl` in the provider's locale. Some browsers ship no data for some languages: Chromium has none for Welsh (`cy`), Irish (`ga`) or Scottish Gaelic (`gd`), so numbers, dates, sort order and names such as Calendar's week-number header there follow the browser's default language (Calendar's weekday headers in English), and dates typed in that language are not read. Before the first render, load an `Intl` polyfill with data for every locale the app can switch to, the ones the browser has included: once the polyfill is in, it formats every locale itself, so a locale whose data is not loaded shows in another loaded locale, such as the first one loaded. Only browsers whose `Intl.DateTimeFormat` lacks the locale, or a feature `shouldPolyfill` checks, download it.",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Polyfill a locale only where needed',
          code: `import {shouldPolyfill} from '@formatjs/intl-datetimeformat/should-polyfill.js';

// One import per locale, so a bundler splits each locale's data into its own
// chunk.
const DATE_LOCALE_DATA: Record<string, () => Promise<unknown>> = {
  'en-GB': () => import('@formatjs/intl-datetimeformat/locale-data/en-GB.js'),
  cy: () => import('@formatjs/intl-datetimeformat/locale-data/cy.js'),
  ga: () => import('@formatjs/intl-datetimeformat/locale-data/ga.js'),
  gd: () => import('@formatjs/intl-datetimeformat/locale-data/gd.js'),
};

export async function polyfillDates(locales: string[]): Promise<void> {
  if (locales.every(locale => shouldPolyfill(locale) == null)) {
    return;
  }
  await import('@formatjs/intl-datetimeformat/polyfill-force.js');
  // Time-zone data for the common zones. A person in another zone sees UTC
  // times; add-all-tz.js has every zone.
  await import('@formatjs/intl-datetimeformat/add-golden-tz.js');
  // The polyfill now formats every locale, even ones the browser has, so load
  // the data of each locale the page shows.
  await Promise.all(locales.map(locale => DATE_LOCALE_DATA[locale]?.()));
}

// Before the first render, every locale the app can switch to:
await polyfillDates(['en-GB', 'cy', 'ga', 'gd']);`,
        },
        {
          type: 'prose',
          text: 'With British English, the time-zone data and one more locale, the polyfill adds about 140 KB (gzip) for the browsers that load it, and each further locale about 29 KB; the `shouldPolyfill` check, about 14 KB, is in every bundle. The polyfill formats only the Gregorian calendar, so where it loads, a Calendar whose `calendar` is not Gregorian shows Gregorian month names. Relative times ("2 days ago") and lists need their own polyfills, `@formatjs/intl-relativetimeformat` and `@formatjs/intl-listformat`. Numbers and display names need their own polyfills, `@formatjs/intl-numberformat` and `@formatjs/intl-displaynames`, with the same locales. For sort order, `@formatjs/intl-collator` has to be forced, because its `shouldPolyfill` reports no need wherever `Intl.Collator` exists; it carries every locale in one bundle of about 1.1 MB (gzip), and it has no Scottish Gaelic data.',
        },
      ],
    },
  ],
};
