// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for InternationalizationProvider (rn-library.md section 4). No runtime.
import type {InternationalizationProviderProps} from './InternationalizationProvider';

export const accepted: InternationalizationProviderProps[] = [
  {locale: 'en', children: null},
  {
    locale: 'pt-BR',
    messages: {pt: {close: 'Fechar'}},
    overrides: {'pt-BR': {clear: 'Apagar'}},
    dir: 'ltr',
    id: 'i18n',
    isHidden: false,
    children: null,
  },
];

export const rejected: InternationalizationProviderProps[] = [
  // prettier-ignore
  // @ts-expect-error locale is required
  {children: null},
  {
    locale: 'en',
    children: null,
    // prettier-ignore
    // @ts-expect-error dir is ltr | rtl
    dir: 'auto',
  },
  {
    locale: 'en',
    children: null,
    // prettier-ignore
    // @ts-expect-error catalogs are keyed by the library's Strings members, not core message ids
    overrides: {en: {'@astryx.selector.placeholder': 'Choose...'}},
  },
  {
    locale: 'en',
    children: null,
    // prettier-ignore
    // @ts-expect-error style is not a prop
    style: {},
  },
  {
    locale: 'en',
    children: null,
    // prettier-ignore
    // @ts-expect-error xstyle is web-only
    xstyle: {},
  },
  {
    locale: 'en',
    children: null,
    // prettier-ignore
    // @ts-expect-error className is web-only
    className: 'x',
  },
  {
    locale: 'en',
    children: null,
    // prettier-ignore
    // @ts-expect-error onPress is not a core event name
    onPress: () => undefined,
  },
  {
    locale: 'en',
    children: null,
    // prettier-ignore
    // @ts-expect-error testID comes from id
    testID: 'x',
  },
  {
    locale: 'en',
    children: null,
    // prettier-ignore
    // @ts-expect-error accessibilityLabel is not a platform override
    accessibilityLabel: 'x',
  },
];
