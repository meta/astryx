// Copyright (c) Meta Platforms, Inc. and affiliates.

/** Strings catalog, locale fallback and direction (what the context holds, not what a screen reader says). */
import React from 'react';
import {renderWithTheme} from '../../test/render';
import {composeLabel} from '../internal/a11y';
import {getLocaleDirection, localeChain} from './context';
import {
  InternationalizationProvider,
  resolveStrings,
} from './InternationalizationProvider';
import {formatNumber} from './numbers';
import {
  catalogList,
  EN_US_STRINGS,
  formatCountMessage,
  formatMessage,
  useStrings,
  type Strings,
} from './strings';

function stringsUnder(
  node: (probe: React.ReactElement) => React.ReactElement,
  options = {},
): Strings {
  let value: Strings | undefined;
  function Probe() {
    value = useStrings();
    return null;
  }
  renderWithTheme(node(<Probe />), options);
  return value as Strings;
}

describe('strings', () => {
  it('defaults to en-US without a provider', () => {
    expect(stringsUnder(probe => probe)).toBe(EN_US_STRINGS);
    expect(EN_US_STRINGS.listSeparator).toBe(', ');
  });

  it('resolves overrides → messages, regional → language → en-US', () => {
    const strings = resolveStrings(
      'pt-BR',
      {pt: {close: 'Fechar', clear: 'Limpar'}, 'pt-BR': {clear: 'Apagar'}},
      {pt: {more: 'Mais'}},
    );
    expect(strings).toMatchObject({
      locale: 'pt-BR',
      close: 'Fechar',
      clear: 'Apagar',
      more: 'Mais',
      selected: 'selected',
    });
  });

  it('renderWithTheme passes test strings through the provider', () => {
    expect(stringsUnder(probe => probe, {strings: {close: 'Shut'}}).close).toBe(
      'Shut',
    );
  });

  it('a component passes useStrings() to composeLabel (Strings satisfies its LabelStrings)', () => {
    let label = '';
    function Labelled() {
      label = composeLabel(useStrings(), [
        'Inbox',
        '3 unread',
        false,
        useStrings().selected,
      ]);
      return null;
    }
    renderWithTheme(<Labelled />);
    expect(label).toBe('Inbox, 3 unread, selected');
    renderWithTheme(
      <InternationalizationProvider
        locale="xx"
        messages={{xx: {listSeparator: ' · ', selected: 'picked'}}}>
        <Labelled />
      </InternationalizationProvider>,
    );
    expect(label).toBe('Inbox · 3 unread · picked');
  });

  it('formatMessage fills {count} templates; an unknown placeholder stays as written', () => {
    expect(formatMessage(EN_US_STRINGS.moreCount, {count: '1,500'})).toBe(
      '1,500 more',
    );
    expect(formatMessage(EN_US_STRINGS.charactersOverLimit, {count: 3})).toBe(
      '3 characters over the limit',
    );
    expect(formatMessage('{count} of {total}', {count: 2})).toBe(
      '2 of {total}',
    );
    expect(
      resolveStrings('de', {
        de: {moreCount: '{count} weitere', keyShift: 'Umschalt'},
      }),
    ).toMatchObject({
      moreCount: '{count} weitere',
      keyShift: 'Umschalt',
      previous: 'Previous',
    });
  });

  it('formatCountMessage localizes the count and picks the plural-one template; catalogList splits weekday lists', () => {
    const s = EN_US_STRINGS;
    expect(formatCountMessage(s, s.resultCount, 1500, s.resultCountOne)).toBe(
      '1,500 results',
    );
    expect(formatCountMessage(s, s.resultCount, 1, s.resultCountOne)).toBe(
      '1 result',
    );
    expect(formatCountMessage(s, s.selectedCount, 1)).toBe('1 selected');
    expect(
      formatCountMessage(
        {locale: 'de-DE'},
        '{count} von {total}',
        2000,
        undefined,
        {total: 'allen'},
      ),
    ).toBe('2.000 von allen');
    expect(formatNumber({locale: 'ar-EG'}, 3)).not.toBe('3');
    expect(catalogList(s.weekdaysShort)).toEqual([
      'Sun',
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
    ]);
    expect(catalogList(s.weekdaysLong)).toHaveLength(7);
  });

  it('derives direction from the locale', () => {
    expect(getLocaleDirection('ar')).toBe('rtl');
    expect(getLocaleDirection('he-IL')).toBe('rtl');
    expect(getLocaleDirection('en-US')).toBe('ltr');
    expect(getLocaleDirection('not a tag!')).toBe('ltr');
    expect(localeChain('zh-Hans-CN')).toEqual(['zh-Hans-CN', 'zh']);
    expect(localeChain('en')).toEqual(['en']);
  });
});
