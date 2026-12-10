// Copyright (c) Meta Platforms, Inc. and affiliates.

// Root-barrel exports of src/i18n (rn-library.md section 3.6).
export {InternationalizationProvider} from './InternationalizationProvider';
export type {InternationalizationProviderProps} from './InternationalizationProvider';
export {INTERNATIONALIZATION_PROVIDER_CONTRACT} from './InternationalizationProvider.contract';
export type {InternationalizationProviderCoreProps} from './InternationalizationProvider.contract';
export {useStrings, EN_US_STRINGS} from './strings';
export type {Strings, StringMessages, StringMessagesByLocale} from './strings';
export {getLocaleDirection} from './context';
export {normalizeLocaleTag, LEGACY_LANGUAGES} from './localeTag';
export type {TextDirection} from './context';
export {formatRelativeTime} from './intlSupport';
export {formatNumber, pluralCategory} from './numbers';
export type {NumberLocale, PluralCategory} from './numbers';
export {formatCountMessage} from './strings';
export {installPluralRulesPolyfill} from './pluralRules';
export type {PluralRulesInstall} from './pluralRules';
