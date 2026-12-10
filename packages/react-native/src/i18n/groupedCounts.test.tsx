// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Counts render grouped: a count of 1000 reaches the view tree, the spoken words and the native bar
 * props as "1,000" (en-US) or "1.000" (de-DE under an InternationalizationProvider), through src/i18n/numbers.ts.
 * These tests check what the view tree and the native props carry, not what a device draws.
 */
import React from 'react';
import {View} from 'react-native';
import {renderWithTheme} from '../../test/render';
import {findByText} from '../../test/tree';
import {AvatarGroupOverflow} from '../AvatarGroup/AvatarGroupOverflow';
import {barButtonBadgeWords} from '../BarButton/BarButton';
import {formatBytes} from '../FileInput/internal/validate';
import {IconBadge} from '../IconBadge/IconBadge';
import {positionWords} from '../internal/platformRoles';
import {toNativeItems} from '../navigation/stack/hostProps';
import {TextArea} from '../TextArea/TextArea';
import {InternationalizationProvider} from './InternationalizationProvider';
import {EN_US_STRINGS} from './strings';

const anchor = <View testID="anchor" />;

describe('a count of 1000 renders grouped', () => {
  it('IconBadge draws and speaks 1,000 (1.000 under de-DE)', () => {
    const en = renderWithTheme(
      <IconBadge count={1000} max={9999}>
        {anchor}
      </IconBadge>,
    );
    expect(findByText(en.root, '1,000')).toBeTruthy();
    const de = renderWithTheme(
      <InternationalizationProvider locale="de-DE">
        <IconBadge count={1000} max={9999}>
          {anchor}
        </IconBadge>
      </InternationalizationProvider>,
    );
    expect(findByText(de.root, '1.000')).toBeTruthy();
    // Above the cap the drawn count is the cap, grouped too.
    const capped = renderWithTheme(
      <IconBadge count={5000} max={1000}>
        {anchor}
      </IconBadge>,
    );
    expect(findByText(capped.root, '1,000+')).toBeTruthy();
  });

  it('AvatarGroupOverflow draws +1,000', () => {
    const tree = renderWithTheme(<AvatarGroupOverflow count={1000} />);
    expect(findByText(tree.root, '+1,000')).toBeTruthy();
  });

  it("TextArea's counter reads 1,200/2,000", () => {
    const tree = renderWithTheme(
      <TextArea
        label="Notes"
        value={'a'.repeat(1200)}
        onChange={() => undefined}
        maxLength={2000}
      />,
    );
    expect(findByText(tree.root, '1,200/2,000')).toBeTruthy();
  });

  it('a bar item badge crosses to the native bar as 1,000 (1.000 for de-DE); words stay words', () => {
    const items = toNativeItems(
      [
        {label: 'Inbox', badge: 1000},
        {label: 'Drafts', badge: 'New'},
      ],
      'right',
    );
    expect(items?.map(item => (item as {badge?: string}).badge)).toEqual([
      '1,000',
      'New',
    ]);
    const de = toNativeItems(
      [{label: 'Inbox', badge: 1000}],
      'right',
      undefined,
      undefined,
      'de-DE',
    );
    expect((de?.[0] as {badge?: string}).badge).toBe('1.000');
  });

  it("BarButton's badge words, a part's position words and file sizes group too", () => {
    expect(barButtonBadgeWords({badge: 1000}, EN_US_STRINGS.badgeNew)).toBe(
      '1,000',
    );
    expect(
      barButtonBadgeWords({badge: 1000}, EN_US_STRINGS.badgeNew, 'de-DE'),
    ).toBe('1.000');
    expect(positionWords(EN_US_STRINGS, {index: 999, count: 1200})).toBe(
      '1,000 of 1,200',
    );
    expect(formatBytes(1_500_000_000, EN_US_STRINGS)).toBe('1,500 MB');
  });
});
