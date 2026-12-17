// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "InternationalizationProvider",
  displayName: "Internationalization Provider",
  group: "Utilities",
  category: "Utility",
  keywords: [
    "i18n",
    "internationalization",
    "localization",
    "locale",
    "translation",
    "translations",
    "provider",
    "language",
  ],
  usage: {
    description: "Wraps your app to set the active locale and (optionally) merge additional translation catalogs + per-locale overrides. Astryx components inside the subtree resolve their strings against this context. If no provider is present, components fall back to the shipped English defaults.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Only the en-US catalog ships; other locales read en-US unless the app passes messages\n- messages and overrides are keyed by the library's Strings members, not core's message ids",
    bestPractices: [
      {
        guidance: true,
        description: "Pass messages for your target locale: only the en-US catalog ships here, and other locales read en-US unless the app passes messages.",
      },
      {
        guidance: true,
        description: "Use a same-shape local catalog only when Astryx has not shipped that locale yet or you are testing in-progress translations.",
      },
      {
        guidance: true,
        description: "Use real BCP 47 tags such as `fr-FR`, `pt-BR`, or `ar-SA`; regional locales fall back to their base language before English.",
      },
      {
        guidance: true,
        description: "The provider does not change the app’s layout direction: on the web, core reads direction from the document’s `dir` attribute, which the app sets itself. Use `getLocaleDirection(locale)` to derive the direction for the provider.",
      },
      {
        guidance: true,
        description: "A locale never selects the calendar: dates show in the Gregorian calendar (core’s `calendar` is not offered here). Date values stay Gregorian ISO strings.",
      },
      {
        guidance: false,
        description: "Cast custom catalog maps to `any`; the i18n package exports `ProviderMessagesByLocale`, `MessagesByLocale`, `Catalog`, and `RuntimeCatalog` for local catalog typing.",
      },
    ],
  },
  props: [
    {
      name: "locale",
      type: "string",
      description: "BCP 47 language tag for the active locale (e.g. \"en\", \"pt\", \"pt-BR\", \"zh-Hans\"). Regional tags fall back to their base language, then to the shipped \"en\" catalog.",
      required: true,
    },
    {
      name: "messages",
      type: "StringMessagesByLocale",
      description: "Optional map of BCP 47 tag to a rich or generated runtime catalog. Import compact shipped catalogs from `@astryxdesign/core/locales/*.generated.js`; the shipped \"en\" catalog is always available and does not need to be listed here.",
    },
    {
      name: "overrides",
      type: "StringMessagesByLocale",
      description: "Sparse per-locale key overrides applied on top of shipped defaults. Overrides are locale-keyed so a runtime locale swap picks up the correct set.",
    },
    {
      name: "dir",
      type: "'ltr' | 'rtl'",
      description: "Explicit text-direction override for the context. When omitted, direction is derived from `locale` via `Intl.Locale.getTextInfo()`. This sets the direction Astryx reads; it does not change the app’s layout direction (on the web, core mirrors from the document’s `dir` attribute, which the app sets itself).",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content to render with the internationalization provider.",
      required: true,
    },
  ],
  examples: [
    {
      label: "English defaults",
      code: `
import {InternationalizationProvider} from '@astryxdesign/react-native';

// StringsSample is the doc site’s preview of the library strings the provider supplies, not a library component.
<InternationalizationProvider
  locale="en-US"
>
  <StringsSample />
</InternationalizationProvider>
`,
    },
    {
      label: "Load a locale catalog",
      code: `
import {InternationalizationProvider} from '@astryxdesign/react-native';

// StringsSample is the doc site’s preview of the library strings the provider supplies, not a library component.
<InternationalizationProvider
  locale="fr-FR"
  messages={{
    "fr-FR": {
      close: "Fermer",
      clear: "Effacer",
      selected: "sélectionné",
      loading: "chargement",
      more: "Plus",
    },
  }}
>
  <StringsSample />
</InternationalizationProvider>
`,
    },
    {
      label: "Override one string",
      code: `
import {InternationalizationProvider} from '@astryxdesign/react-native';

// StringsSample is the doc site’s preview of the library strings the provider supplies, not a library component.
<InternationalizationProvider
  locale="en"
  overrides={{en: {close: "Dismiss dialog"}}}
>
  <StringsSample />
</InternationalizationProvider>
`,
    },
    {
      label: "Regional locale falls back to its language",
      code: `
import {InternationalizationProvider} from '@astryxdesign/react-native';

// StringsSample is the doc site’s preview of the library strings the provider supplies, not a library component.
<InternationalizationProvider
  locale="pt-BR"
  messages={{
    pt: {
      close: "Fechar",
      clear: "Limpar",
      selected: "selecionado",
      loading: "carregando",
      more: "Mais",
    },
  }}
>
  <StringsSample />
</InternationalizationProvider>
`,
    },
    {
      label: "Direction from the locale",
      code: `
import {InternationalizationProvider} from '@astryxdesign/react-native';

// StringsSample is the doc site’s preview of the library strings the provider supplies, not a library component.
<InternationalizationProvider
  locale="ar"
>
  <StringsSample />
</InternationalizationProvider>
`,
    },
  ],
};
