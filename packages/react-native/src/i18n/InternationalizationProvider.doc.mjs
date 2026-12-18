// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "InternationalizationProvider",
  displayName: "Internationalization Provider",
  import: "@astryxdesign/react-native",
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
    description: "Internationalization Provider.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Only the en-US catalog ships; other locales read en-US unless the app passes messages\n- messages and overrides are keyed by the library's Strings members, not core's message ids\n- Not offered here: `ProviderMessagesByLocale`, `RuntimeCatalog` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "Pass messages for your target locale: only the en-US catalog ships here, and other locales read en-US unless the app passes messages.",
      },
      {
        guidance: true,
        description: "The provider does not change the app’s layout direction: on the web, core reads direction from the document’s `dir` attribute, which the app sets itself. Use `getLocaleDirection(locale)` to derive the direction for the provider.",
      },
      {
        guidance: true,
        description: "A locale never selects the calendar: dates show in the Gregorian calendar (core’s `calendar` is not offered here).",
      },
    ],
  },
  props: [
    {
      name: "locale",
      type: "string",
      description: "locale.",
      required: true,
    },
    {
      name: "messages",
      type: "StringMessagesByLocale",
      description: "Optional map of BCP 47 tag to that locale's strings (any subset of the library's strings catalog).",
    },
    {
      name: "overrides",
      type: "StringMessagesByLocale",
      description: "overrides.",
    },
    {
      name: "dir",
      type: "'ltr' | 'rtl'",
      description: "This sets the direction Astryx reads; it does not change the app’s layout direction (on the web, core mirrors from the document’s `dir` attribute, which the app sets itself).",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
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
