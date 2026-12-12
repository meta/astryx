// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {
  InternationalizationProvider,
  type InternationalizationProviderProps,
} from './InternationalizationProvider';
import {INTERNATIONALIZATION_PROVIDER_CONTRACT} from './InternationalizationProvider.contract';
import {StringsSample} from './internal/StringsSample';

// No locale catalog ships besides en-US, so the catalogue examples supply app-side strings.
const frFR = {
  close: 'Fermer',
  clear: 'Effacer',
  selected: 'sélectionné',
  loading: 'chargement',
  more: 'Plus',
};
const pt = {
  close: 'Fechar',
  clear: 'Limpar',
  selected: 'selecionado',
  loading: 'carregando',
  more: 'Mais',
};

function render(props: Partial<InternationalizationProviderProps>) {
  return (
    <InternationalizationProvider {...props} locale={props.locale ?? 'en-US'}>
      <StringsSample />
    </InternationalizationProvider>
  );
}

export const examples = defineExamples<InternationalizationProviderProps>({
  name: 'InternationalizationProvider',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Only the en-US catalog ships; other locales read en-US unless the app passes messages',
    },
    {
      kind: 'missing',
      text: "messages and overrides are keyed by the library's Strings members, not core's message ids",
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'English defaults',
      props: {
        ...seed<InternationalizationProviderProps>(
          'InternationalizationProvider',
          INTERNATIONALIZATION_PROVIDER_CONTRACT,
        ),
        locale: 'en-US',
      },
      source: [
        '// StringsSample is the doc site’s preview of the library strings the provider supplies, not a library component.',
        '<InternationalizationProvider',
        '  locale="en-US"',
        '>',
        '  <StringsSample />',
        '</InternationalizationProvider>',
      ].join('\n'),
      render,
    },
    {
      id: 'locale-catalog',
      title: 'Load a locale catalog',
      description:
        'An app-supplied fr-FR catalog (no non-English catalog ships with the library).',
      props: {locale: 'fr-FR', messages: {'fr-FR': frFR}},
      source: [
        '// StringsSample is the doc site’s preview of the library strings the provider supplies, not a library component.',
        '<InternationalizationProvider',
        '  locale="fr-FR"',
        '  messages={{',
        '    "fr-FR": {',
        '      close: "Fermer",',
        '      clear: "Effacer",',
        '      selected: "sélectionné",',
        '      loading: "chargement",',
        '      more: "Plus",',
        '    },',
        '  }}',
        '>',
        '  <StringsSample />',
        '</InternationalizationProvider>',
      ].join('\n'),
      render,
    },
    {
      id: 'override-one-string',
      title: 'Override one string',
      props: {locale: 'en', overrides: {en: {close: 'Dismiss dialog'}}},
      source: [
        '// StringsSample is the doc site’s preview of the library strings the provider supplies, not a library component.',
        '<InternationalizationProvider',
        '  locale="en"',
        '  overrides={{en: {close: "Dismiss dialog"}}}',
        '>',
        '  <StringsSample />',
        '</InternationalizationProvider>',
      ].join('\n'),
      render,
    },
    {
      id: 'local-fallback-catalog',
      title: 'Regional locale falls back to its language',
      description:
        'pt-BR reads the pt catalog, then en-US for anything missing.',
      props: {locale: 'pt-BR', messages: {pt}},
      source: [
        '// StringsSample is the doc site’s preview of the library strings the provider supplies, not a library component.',
        '<InternationalizationProvider',
        '  locale="pt-BR"',
        '  messages={{',
        '    pt: {',
        '      close: "Fechar",',
        '      clear: "Limpar",',
        '      selected: "selecionado",',
        '      loading: "carregando",',
        '      more: "Mais",',
        '    },',
        '  }}',
        '>',
        '  <StringsSample />',
        '</InternationalizationProvider>',
      ].join('\n'),
      render,
    },
    {
      id: 'rtl-locale',
      title: 'Direction from the locale',
      props: {locale: 'ar'},
      source: [
        '// StringsSample is the doc site’s preview of the library strings the provider supplies, not a library component.',
        '<InternationalizationProvider',
        '  locale="ar"',
        '>',
        '  <StringsSample />',
        '</InternationalizationProvider>',
      ].join('\n'),
      render,
    },
  ],
  stories: [
    {
      id: 'rtl',
      label: 'Right to left from dir, English strings',
      props: {dir: 'rtl'},
    },
    {
      id: 'rtl-locale-ltr',
      label: 'Arabic locale forced left to right',
      example: 'rtl-locale',
      props: {dir: 'ltr'},
    },
    {id: 'hebrew', label: 'Hebrew locale', props: {locale: 'he-IL'}},
    {
      id: 'arabic-catalog',
      label: 'Arabic catalog',
      props: {
        locale: 'ar-EG',
        messages: {
          'ar-EG': {
            close: 'إغلاق',
            clear: 'مسح',
            selected: 'محدد',
            loading: 'جارٍ التحميل',
            more: 'المزيد',
          },
        },
      },
    },
    {
      id: 'chinese-catalog',
      label: 'Chinese catalog',
      props: {
        locale: 'zh-CN',
        messages: {
          'zh-CN': {
            close: '关闭',
            clear: '清除',
            selected: '已选择',
            loading: '正在加载',
            more: '更多',
          },
        },
      },
    },
    {
      id: 'japanese-locale',
      label: 'Japanese locale, no catalog',
      props: {locale: 'ja-JP'},
    },
    {
      id: 'german-long-words',
      label: 'German catalog with long words',
      props: {
        locale: 'de-DE',
        messages: {
          'de-DE': {
            close: 'Schließen',
            clear: 'Eingabefeldinhalt löschen',
            selected: 'ausgewählt',
            loading: 'Wird geladen',
            more: 'Weitere Einstellungsmöglichkeiten',
          },
        },
      },
    },
    {
      id: 'long-override',
      label: 'A long override',
      props: {
        locale: 'en',
        overrides: {
          en: {
            close:
              'Close this dialog and return to the list of projects you were browsing',
          },
        },
      },
    },
    {
      id: 'override-over-catalog',
      label: 'Override over a loaded catalog',
      example: 'locale-catalog',
      props: {overrides: {'fr-FR': {close: 'Fermer la fenêtre'}}},
    },
    {
      id: 'partial-catalog',
      label: 'Catalog with one string, the rest in English',
      props: {locale: 'es-ES', messages: {'es-ES': {close: 'Cerrar'}}},
    },
  ],
});
