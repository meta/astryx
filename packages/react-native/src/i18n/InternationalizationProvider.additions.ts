// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for InternationalizationProvider (rn-library.md section 4; A §1.2). Its contract is generated
// by `npm run contracts`.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'InternationalizationProvider',
  /** No view of its own; `id`/`isHidden` land on the boundary View it renders only when they are given. */
  baseTarget: 'root',
  webOnly: {
    calendar: 'non-Gregorian calendars: dates format in the Gregorian calendar',
  },
  slots: {children: 'content'},
  sameMeaning: {
    children: "the component's content, as on the web",
    dir: 'the text direction of the subtree, as the web dir attribute means it',
  },
  /**
   * core keys catalogs by its message ids (`@astryx.selector.placeholder`); the RN library's strings are the
   * small `Strings` catalog (rn-library.md section 3.6), so both maps are keyed by its member names.
   */
  typeOverrides: {
    messages: 'StringMessagesByLocale',
    overrides: 'StringMessagesByLocale',
  },
  /** BCP 47 tag → a subset of the `Strings` catalog: a record keyed by locale, imported from the strings module. */
  typeImports: {StringMessagesByLocale: 'i18n/strings'},
};
