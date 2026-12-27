// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `normalizeLocaleTag` (src/i18n/localeTag.ts): legacy language codes, separators and casing become the canonical BCP
 * 47 tag; a canonical tag is untouched; nothing is inferred. Then the seam: the provider normalises its `locale` once,
 * so a catalog keyed `he` serves a device reporting `iw`, and `strings.locale` (what `Intl` is called with) is canonical.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {findByTestID} from '../../test/tree';
import {
  InternationalizationProvider,
  resolveStrings,
} from './InternationalizationProvider';
import {getLocaleDirection} from './context';
import {LEGACY_LANGUAGES, normalizeLocaleTag} from './localeTag';
import {useStrings} from './strings';

describe('normalizeLocaleTag', () => {
  it('maps the legacy language codes a device may report', () => {
    expect(normalizeLocaleTag('iw')).toBe('he');
    expect(normalizeLocaleTag('iw-IL')).toBe('he-IL');
    expect(normalizeLocaleTag('in')).toBe('id');
    expect(normalizeLocaleTag('in-ID')).toBe('id-ID');
    expect(normalizeLocaleTag('ji')).toBe('yi');
    expect(normalizeLocaleTag('jw')).toBe('jv');
    expect(normalizeLocaleTag('tl-PH')).toBe('fil-PH');
    expect(normalizeLocaleTag('no')).toBe('nb');
    expect(normalizeLocaleTag('no-NO')).toBe('nb-NO');
    expect(normalizeLocaleTag('mo')).toBe('ro');
    for (const [legacy, canonical] of Object.entries(LEGACY_LANGUAGES)) {
      expect(normalizeLocaleTag(legacy)).toBe(canonical);
    }
  });

  it('normalises separators and casing: language lower, script title, region upper', () => {
    expect(normalizeLocaleTag('zh_hant_tw')).toBe('zh-Hant-TW');
    expect(normalizeLocaleTag('ZH-HANT-TW')).toBe('zh-Hant-TW');
    expect(normalizeLocaleTag('zh-Hant-TW')).toBe('zh-Hant-TW');
    expect(normalizeLocaleTag('PT-br')).toBe('pt-BR');
    expect(normalizeLocaleTag('pt_BR')).toBe('pt-BR');
    expect(normalizeLocaleTag('sr-latn')).toBe('sr-Latn');
    expect(normalizeLocaleTag('es-419')).toBe('es-419');
    expect(normalizeLocaleTag('ES_419')).toBe('es-419');
    expect(normalizeLocaleTag('  en-us ')).toBe('en-US');
  });

  it('leaves canonical tags, variants and extensions as they are and infers nothing', () => {
    for (const tag of [
      'en',
      'en-US',
      'pt-BR',
      'zh-Hant-TW',
      'sr-Latn-RS',
      'es-419',
      'de-DE-u-co-phonebk',
      'ca-ES-valencia',
      'he',
      'fil',
      'nb',
      'id',
    ]) {
      expect(normalizeLocaleTag(tag)).toBe(tag);
    }
    expect(normalizeLocaleTag('zh-TW')).toBe('zh-TW');
    expect(normalizeLocaleTag('de-DE-u-co-phonebk')).toBe('de-DE-u-co-phonebk');
    expect(normalizeLocaleTag('en-US-x-private')).toBe('en-US-x-private');
    expect(normalizeLocaleTag('iw-IL-u-ca-hebrew')).toBe('he-IL-u-ca-hebrew');
  });

  it('lowercases extlang subtags and still finds the script and region after them; `zh` is kept, not folded', () => {
    expect(normalizeLocaleTag('zh_cmn_hans_cn')).toBe('zh-cmn-Hans-CN');
    expect(normalizeLocaleTag('ZH-YUE-HK')).toBe('zh-yue-HK');
    expect(normalizeLocaleTag('zh-cmn-Hans-CN')).toBe('zh-cmn-Hans-CN');
  });

  it("maps Java's legacy Nynorsk locale to nn and other Norwegian forms to nb", () => {
    expect(normalizeLocaleTag('no_NO_NY')).toBe('nn-NO');
    expect(normalizeLocaleTag('no-NY')).toBe('nn');
    expect(normalizeLocaleTag('no_NO')).toBe('nb-NO');
    expect(normalizeLocaleTag('nn-NO')).toBe('nn-NO');
    expect(normalizeLocaleTag('nb')).toBe('nb');
  });

  it('returns an empty or unrecognisable tag trimmed, with separators unified', () => {
    expect(normalizeLocaleTag('')).toBe('');
    expect(normalizeLocaleTag('   ')).toBe('');
    expect(normalizeLocaleTag('english')).toBe('english');
    expect(normalizeLocaleTag('1234_x')).toBe('1234-x');
    expect(normalizeLocaleTag('-')).toBe('-');
  });

  it('agrees with Intl.getCanonicalLocales where the engine has it', () => {
    const canonical = (
      Intl as unknown as {getCanonicalLocales?: (tag: string) => string[]}
    ).getCanonicalLocales;
    if (typeof canonical !== 'function') {
      return;
    }
    for (const tag of [
      'iw',
      'in-ID',
      'zh_hant_tw',
      'PT-br',
      'sr-latn',
      'ji',
      'jw',
    ]) {
      // Intl keeps `no` as the macrolanguage and maps the others the same way.
      expect(normalizeLocaleTag(tag)).toBe(
        canonical(tag.replace(/_/g, '-'))[0],
      );
    }
  });
});

describe('the provider normalises its locale once', () => {
  function Probe(): React.JSX.Element {
    const strings = useStrings();
    return <Text testID="probe">{`${strings.locale}|${strings.close}`}</Text>;
  }

  it('serves a catalog keyed by the canonical tag to a device reporting the legacy one', () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <InternationalizationProvider
          locale="iw-IL"
          messages={{he: {close: 'סגור'}}}>
          <Probe />
        </InternationalizationProvider>,
      );
    });
    expect(findByTestID(tree!.root, 'probe').props.children).toBe('he-IL|סגור');
    act(() => tree!.unmount());
  });

  it('warns once in development when a catalog is keyed by a tag the provider would normalise away', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      resolveStrings('iw', {iw: {close: 'סגור'}});
      resolveStrings('iw', {iw: {close: 'סגור'}});
      resolveStrings('he', {he: {close: 'סגור'}}, {pt_BR: {close: 'Fechar'}});
      expect(warn).toHaveBeenCalledTimes(2);
      expect(warn.mock.calls[0]?.[0]).toMatch(
        /messages\["iw"\] never matches: the provider normalises its locale to "he"/,
      );
      expect(warn.mock.calls[1]?.[0]).toMatch(
        /overrides\["pt_BR"\] never matches.*"pt-BR"/,
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('resolves strings and direction from the canonical tag; a canonical tag is unchanged', () => {
    expect(resolveStrings('in_id', {id: {close: 'Tutup'}}).locale).toBe(
      'id-ID',
    );
    expect(resolveStrings('in_id', {id: {close: 'Tutup'}}).close).toBe('Tutup');
    expect(resolveStrings('pt-BR', {pt: {close: 'Fechar'}})).toMatchObject({
      locale: 'pt-BR',
      close: 'Fechar',
    });
    expect(getLocaleDirection('iw')).toBe('rtl');
    expect(getLocaleDirection(normalizeLocaleTag('iw'))).toBe('rtl');
    expect(getLocaleDirection(normalizeLocaleTag('ji-US'))).toBe('rtl');
  });
});
