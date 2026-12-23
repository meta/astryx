// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Timestamp. These tests check what the view tree sets (words, tooltip rows, text styles), not what VoiceOver or
 * TalkBack read or what a device draws. Expected words are built with the same Intl calls in the device zone, so
 * the tests hold in any time zone.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, textContent} from '../../test/tree';
import {textStyle} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {
  englishRelative,
  formatAbsolute,
  formatTimestamp,
  parseInstant,
} from './internal/format';
import {Tooltip} from '../Tooltip/Tooltip';
import {Timestamp} from './Timestamp';
import {TIMESTAMP_CONTRACT} from './Timestamp.contract';
import {examples} from './Timestamp.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderStamp(
  node: React.ReactElement,
  options: {locale?: string} = {},
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    options.locale ? {strings: {locale: options.locale}} : {},
  );
  return {tree, root: findByTestID(tree.root, 'ts'), a: a as Astryx};
}

const NOW = Date.parse('2026-02-19T17:00:00Z');
const INSTANT = '2025-03-21T21:51:07Z';
const ms = Date.parse(INSTANT);
const dt = (options: Intl.DateTimeFormatOptions, locale = 'en-US') =>
  new Intl.DateTimeFormat(locale, options).format(ms);
/** The VisuallyHidden copy Tooltip adds for screen readers, joined: the tooltip's words. */
const hiddenWords = (root: renderer.ReactTestInstance) =>
  root
    .findAll(
      node =>
        (node.type as unknown) === 'Text' &&
        flattenedStyle(node).position === 'absolute',
    )
    .map(textContent);

describe('Timestamp', () => {
  beforeEach(() => jest.setSystemTime(NOW));

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: auto, supporting, secondary, tooltip on, threshold one week', () => {
    const core = TIMESTAMP_CONTRACT.core;
    expect([
      core.format?.default,
      core.autoThreshold?.default,
      core.hasTooltip?.default,
      core.isTimezoneShown?.default,
      core.isLive?.default,
      core.type?.default,
      core.color?.default,
    ]).toEqual(['auto', 604800, true, false, false, 'supporting', 'secondary']);
    const {root, a} = renderStamp(<Timestamp id="ts" value={INSTANT} />);
    expect(flattenedStyle(root)).toMatchObject({
      color: a.tokens.color.textSecondary,
      fontSize: a.tokens.font.supporting.size,
    });
    // Older than the threshold: auto shows date_time.
    expect(textContent(root)).toBe(
      dt({
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
    );
  });

  it('value: ISO 8601 or decimal Unix seconds; an unparseable value is shown as given', () => {
    expect(parseInstant('1742593867')).toBe(1742593867000);
    expect(parseInstant(INSTANT)).toBe(ms);
    expect(Number.isNaN(parseInstant('soon'))).toBe(true);
    expect(
      textContent(
        renderStamp(
          <Timestamp id="ts" value="1742593867" format="unix_seconds" />,
        ).root,
      ),
    ).toBe('1742593867');
    expect(
      textContent(renderStamp(<Timestamp id="ts" value="soon" />).root),
    ).toBe('soon');
  });

  it('absolute formats never read the current time', () => {
    const cases = {
      date: dt({month: 'short', day: 'numeric', year: 'numeric'}),
      date_long: dt({month: 'long', day: 'numeric', year: 'numeric'}),
      date_weekday: dt({
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      time: dt({hour: 'numeric', minute: '2-digit'}),
      unix_seconds: String(Math.floor(ms / 1000)),
    } as const;
    for (const [format, expected] of Object.entries(cases)) {
      expect(
        textContent(
          renderStamp(
            <Timestamp
              id="ts"
              value={INSTANT}
              format={format as keyof typeof cases}
            />,
          ).root,
        ),
      ).toBe(expected);
    }
    const local = new Date(ms);
    const two = (n: number) => String(n).padStart(2, '0');
    const date = `${local.getFullYear()}-${two(local.getMonth() + 1)}-${two(local.getDate())}`;
    const time = `${two(local.getHours())}:${two(local.getMinutes())}:${two(local.getSeconds())}`;
    expect(
      textContent(
        renderStamp(<Timestamp id="ts" value={INSTANT} format="system_date" />)
          .root,
      ),
    ).toBe(date);
    expect(
      textContent(
        renderStamp(<Timestamp id="ts" value={INSTANT} format="system_time" />)
          .root,
      ),
    ).toBe(time);
    expect(
      textContent(
        renderStamp(
          <Timestamp
            id="ts"
            value={INSTANT}
            format="system_date_time"
            isTimezoneShown
          />,
        ).root,
      ),
    ).toBe(`${date} ${time}`);
    expect(
      formatAbsolute(ms, 'system_date_time', 'en-US', {timeZone: 'UTC'}),
    ).toBe('2025-03-21 21:51:07');
  });

  it('isTimezoneShown appends the zone to date_time and time only', () => {
    expect(
      textContent(
        renderStamp(
          <Timestamp id="ts" value={INSTANT} format="time" isTimezoneShown />,
        ).root,
      ),
    ).toBe(dt({hour: 'numeric', minute: '2-digit', timeZoneName: 'short'}));
    expect(
      textContent(
        renderStamp(
          <Timestamp id="ts" value={INSTANT} format="date" isTimezoneShown />,
        ).root,
      ),
    ).toBe(dt({month: 'short', day: 'numeric', year: 'numeric'}));
  });

  it('relative: long and narrow wording; auto switches at the threshold; locale from the provider', () => {
    const twoHoursAgo = new Date(NOW - 2 * 3600 * 1000).toISOString();
    expect(
      textContent(
        renderStamp(<Timestamp id="ts" value={twoHoursAgo} format="relative" />)
          .root,
      ),
    ).toBe('2 hours ago');
    expect(
      textContent(
        renderStamp(
          <Timestamp id="ts" value={twoHoursAgo} format="relative_short" />,
        ).root,
      ),
    ).toBe('2h ago');
    expect(
      textContent(renderStamp(<Timestamp id="ts" value={twoHoursAgo} />).root),
    ).toBe('2 hours ago');
    expect(
      textContent(
        renderStamp(
          <Timestamp id="ts" value={twoHoursAgo} autoThreshold={60} />,
        ).root,
      ),
    ).not.toMatch(/ago/);
    expect(
      textContent(
        renderStamp(
          <Timestamp id="ts" value={twoHoursAgo} format="relative" />,
          {locale: 'fr-FR'},
        ).root,
      ),
    ).toBe(
      new Intl.RelativeTimeFormat('fr-FR', {numeric: 'always'}).format(
        -2,
        'hour',
      ),
    );
    expect(
      textContent(
        renderStamp(<Timestamp id="ts" value={INSTANT} format="date" />, {
          locale: 'de-DE',
        }).root,
      ),
    ).toBe(dt({month: 'short', day: 'numeric', year: 'numeric'}, 'de-DE'));
  });

  it('relative: months and years are calendar months, as in core; shorter spans step through weeks', () => {
    // Local-time constructors keep the calendar dates fixed in any zone.
    const at = (y: number, m: number, d: number) =>
      new Date(y, m - 1, d, 12).getTime();
    const words = (
      ms: number,
      now: number,
      format: 'relative' | 'relative_short' = 'relative',
    ) =>
      formatTimestamp(ms, format, 'en-US', {
        now,
        autoThreshold: 0,
        showZone: false,
      });
    const cases: Array<[number, number, string]> = [
      [at(2026, 6, 25), at(2026, 12, 22), '5 months ago'],
      [at(2025, 12, 27), at(2026, 12, 22), '11 months ago'],
      [at(2025, 12, 23), at(2026, 12, 22), '11 months ago'],
      [at(2025, 12, 22), at(2026, 12, 22), '1 year ago'],
      [at(2027, 1, 31), at(2027, 2, 28), '1 month ago'],
      [at(2027, 1, 31), at(2027, 2, 27), '3 weeks ago'],
      [at(2028, 2, 29), at(2029, 2, 28), '1 year ago'],
      [at(2028, 1, 1), at(2028, 12, 31), '11 months ago'],
      [at(2026, 3, 1), at(2026, 3, 31), '4 weeks ago'],
      [at(2026, 12, 22), at(2026, 6, 25), 'in 5 months'],
      [at(2027, 6, 25), at(2026, 6, 25), 'in 1 year'],
    ];
    for (const [ms, now, expected] of cases) {
      expect([new Date(ms).toDateString(), words(ms, now)]).toEqual([
        new Date(ms).toDateString(),
        expected,
      ]);
    }
    expect(words(at(2025, 12, 23), at(2026, 12, 22), 'relative_short')).toBe(
      '11mo ago',
    );
    const now = at(2026, 12, 22);
    for (let days = 330; days <= 366; days++) {
      expect(words(now - days * 86400000, now)).not.toBe('12 months ago');
    }
  });

  it("without Intl.RelativeTimeFormat (Hermes): English words from CLDR's English patterns, other locales absolute", () => {
    const units: Array<[number, Intl.RelativeTimeFormatUnit]> = [
      [-30, 'second'],
      [-5, 'minute'],
      [-1, 'hour'],
      [-2, 'hour'],
      [-3, 'day'],
      [-1, 'week'],
      [-2, 'month'],
      [-1, 'year'],
      [0, 'second'],
      [2, 'day'],
    ];
    for (const style of ['long', 'narrow'] as const) {
      for (const [value, unit] of units) {
        expect([
          style,
          value,
          unit,
          englishRelative(value, unit, style),
        ]).toEqual([
          style,
          value,
          unit,
          new Intl.RelativeTimeFormat('en', {style, numeric: 'always'}).format(
            value,
            unit,
          ),
        ]);
      }
    }
    const intl = Intl as {RelativeTimeFormat?: unknown};
    const saved = intl.RelativeTimeFormat;
    try {
      intl.RelativeTimeFormat = undefined;
      const twoHoursAgo = new Date(NOW - 2 * 3600 * 1000).toISOString();
      expect(
        textContent(
          renderStamp(
            <Timestamp id="ts" value={twoHoursAgo} format="relative_short" />,
          ).root,
        ),
      ).toBe('2h ago');
      expect(
        textContent(
          renderStamp(
            <Timestamp id="ts" value={twoHoursAgo} format="relative" />,
          ).root,
        ),
      ).toBe('2 hours ago');
      expect(
        textContent(
          renderStamp(
            <Timestamp id="ts" value={twoHoursAgo} format="relative" />,
            {locale: 'fr-FR'},
          ).root,
        ),
      ).not.toMatch(/ago|il y a/);
    } finally {
      intl.RelativeTimeFormat = saved;
    }
  });

  it('isLive: relative words update as time passes; without it they stay', () => {
    const value = new Date(NOW - 50 * 1000).toISOString();
    const live = renderStamp(
      <Timestamp id="ts" value={value} format="relative" isLive />,
    );
    const still = renderStamp(
      <Timestamp id="ts" value={value} format="relative" />,
    );
    expect(textContent(live.root)).toBe('50 seconds ago');
    // One act per second: React runs the effect that schedules the next tick when each act ends.
    for (let second = 0; second < 15; second++) {
      act(() => jest.advanceTimersByTime(1000));
    }
    expect(textContent(findByTestID(live.tree.root, 'ts'))).toBe(
      '1 minute ago',
    );
    expect(textContent(findByTestID(still.tree.root, 'ts'))).toBe(
      '50 seconds ago',
    );
    act(() => live.tree.unmount());
  });

  it('tooltip: on relative words by default (the full date), off for absolute formats and hasTooltip=false; rows from tooltipEntries', () => {
    const recent = new Date(NOW - 3600 * 1000).toISOString();
    const relative = renderStamp(
      <Timestamp id="ts" value={recent} format="relative" />,
    );
    expect(hiddenWords(relative.tree.root)).toEqual([
      formatAbsolute(Date.parse(recent), 'full', 'en-US'),
    ]);
    expect(
      hiddenWords(
        renderStamp(<Timestamp id="ts" value={INSTANT} format="date" />).tree
          .root,
      ),
    ).toEqual([]);
    expect(
      hiddenWords(
        renderStamp(
          <Timestamp
            id="ts"
            value={recent}
            format="relative"
            hasTooltip={false}
          />,
        ).tree.root,
      ),
    ).toEqual([]);
    const zones = renderStamp(
      <Timestamp
        id="ts"
        value={INSTANT}
        format="date"
        tooltipEntries={[
          {label: 'UTC', timezoneID: 'UTC', format: 'system_date_time'},
          {timezoneID: 'Asia/Tokyo', format: 'time'},
        ]}
      />,
    );
    const words = zones.tree.root
      .findAll(node => (node.type as unknown) === 'Text')
      .map(textContent);
    expect(words).toEqual(
      expect.arrayContaining([
        'UTC',
        '2025-03-21 21:51:07',
        new Intl.DateTimeFormat('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          timeZone: 'Asia/Tokyo',
          timeZoneName: 'short',
        }).format(ms),
      ]),
    );
  });

  it('web parity (core TimestampHoverCard.tsx): labels are supporting secondary words, values body primary words, rows s2/s4 apart', () => {
    const {tree, a} = renderStamp(
      <Timestamp
        id="ts"
        value={INSTANT}
        format="date"
        tooltipEntries={[
          {label: 'UTC', timezoneID: 'UTC', format: 'system_date_time'},
        ]}
      />,
    );
    const label = tree.root.findAll(
      node => (node.type as unknown) === 'Text' && textContent(node) === 'UTC',
    )[0]!;
    const value = tree.root.findAll(
      node =>
        (node.type as unknown) === 'Text' &&
        textContent(node) === '2025-03-21 21:51:07',
    )[0]!;
    expect(flattenedStyle(label)).toMatchObject({
      color: a.tokens.color.textSecondary,
      fontSize: textStyle(a, 'supporting').fontSize,
    });
    expect(flattenedStyle(value)).toMatchObject({
      color: a.tokens.color.textPrimary,
      fontSize: textStyle(a, 'body').fontSize,
    });
    let row = label.parent;
    while (row && (row.type as unknown) !== 'View') {
      row = row.parent;
    }
    expect(flattenedStyle(row!)).toMatchObject({columnGap: a.tokens.space.s4});
  });

  it('touch: the card opens with a still tap on the time (Tooltip touchTrigger always), since the words have no tap of their own', () => {
    const {tree} = renderStamp(
      <Timestamp
        id="ts"
        value={INSTANT}
        format="date"
        tooltipEntries={[{label: 'UTC', timezoneID: 'UTC'}]}
      />,
    );
    expect(tree.root.findByType(Tooltip).props.touchTrigger).toBe('always');
  });

  it('typography: type, size, colour and weight go to the library Text', () => {
    const {root, a} = renderStamp(
      <Timestamp
        id="ts"
        value={INSTANT}
        format="date"
        type="body"
        size="lg"
        color="primary"
        weight="bold"
      />,
    );
    expect(flattenedStyle(root)).toMatchObject({
      color: a.tokens.color.textPrimary,
      fontSize: a.tokens.font.size.lg,
    });
  });

  it('accessibility: plain words; no role or extra label', () => {
    const {root} = renderStamp(
      <Timestamp id="ts" value={INSTANT} format="date" />,
    );
    expect(root.props.accessibilityRole).toBeUndefined();
    expect(root.props.accessibilityLabel).toBeUndefined();
  });

  it('base props: id → testID + nativeID on the words; isHidden hides them', () => {
    expect(
      renderStamp(<Timestamp id="ts" value={INSTANT} />).root.props.nativeID,
    ).toBe('ts');
    const hidden = renderStamp(
      <Timestamp id="ts" value={INSTANT} isHidden />,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing, live or not', () => {
    const tree = renderWithTheme(
      <Timestamp
        value={new Date(NOW - 5000).toISOString()}
        format="relative"
        isLive
      />,
    );
    act(() => jest.advanceTimersByTime(5000));
    act(() => tree.update(themedElement(<Timestamp value={INSTANT} />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() => tree.unmount());
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Timestamp id="ts" value={INSTANT} format="date" />,
      root => [findByTestID(root, 'ts')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Timestamp id="ts" value={INSTANT} format="date" />,
      );
    });
    expect(
      findByText(
        tree!.root,
        dt({month: 'short', day: 'numeric', year: 'numeric'}),
      ),
    ).toBeTruthy();
  });
});
