// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartLegend.test.tsx
 * @input Uses vitest, @testing-library/react, ChartLegend
 * @output Functional tests for chart legend semantics, localization, and layout
 * @position Colocated test for ChartLegend.tsx (issue #4295 viz coverage)
 */

import {useContext} from 'react';
import {describe, it, expect, beforeEach, afterEach, vi} from 'vitest';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Chart} from './Chart';
import {ChartLegend} from './ChartLegend';
import {line} from './marks/line';
import {
  ChartSeriesHighlightContext,
  type ChartSeriesHighlightValue,
} from './seriesHighlight';
import type {SeriesDef} from './types';
import {InternationalizationProvider} from '@astryxdesign/core';

const items = [
  {label: 'Revenue', color: '#ff0000', type: 'bar'},
  {label: 'Profit', color: '#00ff00', type: 'line'},
];

describe('ChartLegend', () => {
  it('exposes list semantics with one item per legend entry', () => {
    render(<ChartLegend items={items} />);
    const list = screen.getByRole('list', {name: 'Chart legend'});
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Revenue')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Profit')).toBeInTheDocument();
  });

  it('localizes the list label', () => {
    render(
      <InternationalizationProvider
        locale="fr"
        messages={{
          fr: {
            '@astryx.chartLegend.label': {
              defaultMessage: 'Légende du graphique',
            },
          },
        }}>
        <ChartLegend items={items} />
      </InternationalizationProvider>,
    );

    expect(
      screen.getByRole('list', {name: 'Légende du graphique'}),
    ).toBeInTheDocument();
  });

  it('renders a decorative swatch in each entry with the item color', () => {
    render(<ChartLegend items={items} />);
    const rows = screen.getAllByRole('listitem');
    const firstSwatch = rows[0].querySelector('[aria-hidden="true"]');
    const secondSwatch = rows[1].querySelector('[aria-hidden="true"]');
    expect(firstSwatch).not.toBeNull();
    expect(firstSwatch!.getAttribute('style')).toContain('#ff0000');
    expect(secondSwatch!.getAttribute('style')).toContain('#00ff00');
  });

  it('renders nothing when there are no items', () => {
    const {container} = render(<ChartLegend items={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing when items are omitted entirely', () => {
    const {container} = render(<ChartLegend />);
    expect(container.firstChild).toBeNull();
  });

  it('keeps list semantics in the vertical (start/end) orientation', () => {
    render(<ChartLegend items={items} position="end" />);
    const list = screen.getByRole('list', {name: 'Chart legend'});
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
  });

  it('draws each label as secondary supporting text', () => {
    render(<ChartLegend items={items} />);
    const label = getComputedStyle(screen.getByText('Revenue'));
    expect(label.fontSize).toBe('var(--text-supporting-size)');
    expect(label.fontWeight).toBe('var(--text-supporting-weight)');
    expect(label.lineHeight).toBe('var(--text-supporting-leading)');
    expect(label.color).toBe('var(--color-text-secondary)');
  });

  it('puts the smallest spacing step between a key and its label', () => {
    render(<ChartLegend items={items} />);
    for (const row of screen.getAllByRole('listitem')) {
      expect(getComputedStyle(row).columnGap).toBe('var(--spacing-1)');
    }
  });

  it('puts the third spacing step between items and between wrapped rows', () => {
    render(<ChartLegend items={items} />);
    const list = getComputedStyle(screen.getByRole('list'));
    expect(list.columnGap).toBe('var(--spacing-3)');
    expect(list.rowGap).toBe('var(--spacing-3)');
    expect(list.flexWrap).toBe('wrap');
  });

  it('puts the third spacing step between items in a start or end column', () => {
    for (const position of ['start', 'end'] as const) {
      const {unmount} = render(
        <ChartLegend items={items} position={position} />,
      );
      expect(getComputedStyle(screen.getByRole('list')).rowGap).toBe(
        'var(--spacing-3)',
      );
      unmount();
    }
  });
});

// ─── Highlight input ───────────────────────────────────────────────────────

describe('ChartLegend highlight input inside Chart', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly callback: ResizeObserverCallback) {}
        observe(target: Element) {
          queueMicrotask(() =>
            this.callback(
              [
                {
                  target,
                  contentRect: {width: 600},
                } as unknown as ResizeObserverEntry,
              ],
              this as unknown as ResizeObserver,
            ),
          );
        }
        unobserve() {}
        disconnect() {}
      },
    );
  });
  // jsdom has no :focus-visible heuristic. Model the browser's for elements
  // that take no text: focus after a key press matches, focus after a pointer
  // press does not.
  let lastInputWasKey = false;
  const onKey = () => (lastInputWasKey = true);
  const onPointer = () => (lastInputWasKey = false);
  beforeEach(() => {
    lastInputWasKey = false;
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('mousedown', onPointer, true);
    const realMatches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      return selector === ':focus-visible'
        ? this === document.activeElement && lastInputWasKey
        : realMatches.call(this, selector);
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('pointerdown', onPointer, true);
    document.removeEventListener('mousedown', onPointer, true);
  });

  interface Probe {
    current: ChartSeriesHighlightValue | null;
  }
  function HighlightProbe({probe}: {probe: Probe}) {
    probe.current = useContext(ChartSeriesHighlightContext);
    return null;
  }
  const data = [
    {x: 'a', p: 1, q: 2, r: 3},
    {x: 'b', p: 2, q: 3, r: 4},
  ];
  const threeLines = () => [
    line('p', {label: 'P'}),
    line('q', {label: 'Q'}),
    line('r', {label: 'R'}),
  ];

  async function renderLegend(
    props: Partial<React.ComponentProps<typeof Chart>> = {},
    series: SeriesDef[] = threeLines(),
  ) {
    const probe: Probe = {current: null};
    const view = render(
      <Chart data={data} xKey="x" series={series} legend {...props}>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    await act(async () => {});
    const list = screen.getByRole('list', {name: 'Chart legend'});
    const rows = within(list).getAllByRole('listitem');
    // The item each source names, newest last.
    const sources = () =>
      (probe.current?.store.getSources() ?? []).map(
        s =>
          `${s.kind}:${rows.findIndex((_, i) => probe.current?.items?.[i].key === s.item)}`,
      );
    return {...view, probe, list, rows, sources};
  }

  const tabbable = (rows: HTMLElement[]) =>
    rows.filter(row => row.getAttribute('tabindex') === '0');

  it('starts the hover source on a mouse over an item, moves it with the pointer, and ends it off the items', async () => {
    const {rows, sources} = await renderLegend();
    fireEvent.pointerOver(rows[0], {pointerType: 'mouse'});
    expect(sources()).toEqual(['hover:0']);
    // Crossing straight into the next item never leaves the legend unset.
    fireEvent.pointerOut(rows[0], {
      pointerType: 'mouse',
      relatedTarget: rows[1],
    });
    expect(sources()).toEqual(['hover:0']);
    fireEvent.pointerOver(rows[1], {pointerType: 'mouse'});
    expect(sources()).toEqual(['hover:1']);
    fireEvent.pointerOut(rows[1], {
      pointerType: 'mouse',
      relatedTarget: document.body,
    });
    expect(sources()).toEqual([]);
  });

  it('answers a hovering pen, and no touch or pen in contact', async () => {
    const {rows, sources} = await renderLegend();
    fireEvent.pointerOver(rows[0], {pointerType: 'touch'});
    fireEvent.pointerOver(rows[1], {pointerType: 'pen', buttons: 1});
    expect(sources()).toEqual([]);
    fireEvent.pointerOver(rows[2], {pointerType: 'pen', buttons: 0});
    expect(sources()).toEqual(['hover:2']);
  });

  it('ends a pen hover when the pen touches down and leaves, moves or is cancelled', async () => {
    const {rows, list, sources} = await renderLegend();
    const pen = {pointerType: 'pen', pointerId: 7};
    // Hover A, touch down, leave the legend in contact: the hover ends.
    fireEvent.pointerOver(rows[0], {...pen, buttons: 0});
    expect(sources()).toEqual(['hover:0']);
    fireEvent.pointerOut(rows[0], {
      ...pen,
      buttons: 1,
      relatedTarget: document.body,
    });
    expect(sources()).toEqual([]);
    // Hover A, touch down, slide onto B in contact: A ends and B starts
    // nothing, since a pen in contact does not hover.
    fireEvent.pointerOver(rows[0], {...pen, buttons: 0});
    fireEvent.pointerOut(rows[0], {...pen, buttons: 1, relatedTarget: rows[1]});
    fireEvent.pointerOver(rows[1], {...pen, buttons: 1});
    expect(sources()).toEqual([]);
    // Hover A, then the browser cancels the pen: the hover ends.
    fireEvent.pointerOver(rows[0], {...pen, buttons: 0});
    fireEvent.pointerCancel(list, pen);
    expect(sources()).toEqual([]);
  });

  it('keeps a mouse hover while another pointer leaves or is cancelled', async () => {
    const {rows, list, sources} = await renderLegend();
    fireEvent.pointerOver(rows[0], {pointerType: 'mouse', pointerId: 1});
    fireEvent.pointerOut(rows[1], {
      pointerType: 'touch',
      pointerId: 9,
      relatedTarget: document.body,
    });
    fireEvent.pointerCancel(list, {pointerType: 'touch', pointerId: 9});
    expect(sources()).toEqual(['hover:0']);
  });

  it('gives a click, Enter and Space no action beyond the hover', async () => {
    const {rows, sources, probe} = await renderLegend();
    const before = probe.current!.store.getSources();
    fireEvent.click(rows[0]);
    fireEvent.keyDown(rows[0], {key: 'Enter'});
    fireEvent.keyDown(rows[0], {key: ' '});
    expect(probe.current!.store.getSources()).toBe(before);
    expect(sources()).toEqual([]);
  });

  it('makes the items one roving tab stop, named by their labels, with no toggle state', async () => {
    const {rows, list} = await renderLegend();
    expect(tabbable(rows)).toEqual([rows[0]]);
    for (const row of rows) {
      expect(row).toHaveAttribute('role', 'listitem');
      const label = document.getElementById(
        row.getAttribute('aria-labelledby')!,
      );
      expect(label?.textContent).toBe(row.textContent);
      expect(row).not.toHaveAttribute('aria-pressed');
      expect(row).not.toHaveAttribute('aria-selected');
      expect(row).not.toHaveAttribute('aria-checked');
    }
    expect(within(list).getByRole('listitem', {name: 'Q'})).toBe(rows[1]);
  });

  it('moves focus with arrows, wraps, jumps with Home and End, and highlights the focused item', async () => {
    const user = userEvent.setup();
    const {rows, sources} = await renderLegend();
    await user.tab();
    expect(rows[0]).toHaveFocus();
    expect(sources()).toEqual(['focus:0']);
    await user.keyboard('{ArrowRight}');
    expect(rows[1]).toHaveFocus();
    expect(sources()).toEqual(['focus:1']);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(rows[0]).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(rows[2]).toHaveFocus();
    await user.keyboard('{Home}');
    expect(rows[0]).toHaveFocus();
    await user.keyboard('{End}');
    expect(rows[2]).toHaveFocus();
    expect(sources()).toEqual(['focus:2']);
    expect(tabbable(rows)).toEqual([rows[2]]);
  });

  it('follows the rendered direction for ArrowLeft and ArrowRight', async () => {
    const user = userEvent.setup();
    const {rows, list} = await renderLegend();
    // jsdom resolves direction from the element's own dir attribute only.
    list.setAttribute('dir', 'rtl');
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(rows[1]).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(rows[0]).toHaveFocus();
  });

  it('clears on Escape and keeps focus, then starts again on the next arrow, Home or End', async () => {
    const user = userEvent.setup();
    const {rows, sources} = await renderLegend();
    await user.tab();
    fireEvent.pointerOver(rows[2], {pointerType: 'mouse'});
    expect(sources()).toEqual(['focus:0', 'hover:2']);
    await user.keyboard('{Escape}');
    expect(sources()).toEqual([]);
    expect(rows[0]).toHaveFocus();
    // Home on the item that already has focus starts the source again.
    await user.keyboard('{Home}');
    expect(sources()).toEqual(['focus:0']);
  });

  it('starts no focus source for focus a pointer press gives, and ends a keyboard one there', async () => {
    const user = userEvent.setup();
    const {rows, sources} = await renderLegend();
    // A mouse press focuses an item: no keyboard focus, so no focus source.
    await user.pointer({keys: '[MouseLeft]', target: rows[1]});
    expect(rows[1]).toHaveFocus();
    expect(sources().filter(s => s.startsWith('focus'))).toEqual([]);
    // Keyboard focus on an item, then a press on another: the source ends.
    await user.keyboard('{ArrowLeft}');
    expect(rows[0]).toHaveFocus();
    expect(sources().filter(s => s.startsWith('focus'))).toEqual(['focus:0']);
    await user.pointer({keys: '[MouseLeft]', target: rows[2]});
    expect(rows[2]).toHaveFocus();
    expect(sources().filter(s => s.startsWith('focus'))).toEqual([]);
    // The pressed item holds the one tab stop, so Tab comes back to it.
    expect(tabbable(rows)).toEqual([rows[2]]);
  });

  it('ends the focus source when focus leaves the items', async () => {
    const user = userEvent.setup();
    const {sources} = await renderLegend();
    await user.tab();
    expect(sources()).toEqual(['focus:0']);
    await user.tab();
    expect(sources()).toEqual([]);
  });

  it.each([
    [
      'highlightBehavior none',
      {legend: {highlightBehavior: 'none' as const}},
      threeLines,
    ],
    [
      'caller-supplied items',
      {
        legend: {
          items: [
            {label: 'P', color: '#000000'},
            {label: 'Q', color: '#ffffff'},
          ],
        },
      },
      threeLines,
    ],
    ['one item', {}, () => [line('p', {label: 'P'})]],
  ])('takes no tab stop and no input with %s', async (_, props, series) => {
    const {rows, probe} = await renderLegend(props, series());
    expect(tabbable(rows)).toEqual([]);
    for (const row of rows) {
      expect(row).not.toHaveAttribute('tabindex');
      expect(row).not.toHaveAttribute('aria-labelledby');
    }
    fireEvent.pointerOver(rows[0], {pointerType: 'mouse'});
    expect(probe.current!.store.getSources()).toEqual([]);
  });

  it('leaves a ChartLegend a caller renders inside Chart plain, even with as many items as the built-in legend', async () => {
    const probe: Probe = {current: null};
    render(
      <Chart
        data={data}
        xKey="x"
        series={[line('p', {label: 'P'}), line('q', {label: 'Q'})]}
        legend>
        <HighlightProbe probe={probe} />
        <ChartLegend
          items={[
            {label: 'Alpha', color: '#000000'},
            {label: 'Beta', color: '#ffffff'},
          ]}
          position="end"
        />
      </Chart>,
    );
    await act(async () => {});
    const lists = screen.getAllByRole('list', {name: 'Chart legend'});
    const custom = lists.find(list => within(list).queryByText('Alpha'))!;
    const builtIn = lists.find(list => within(list).queryByText('P'))!;
    const builtInRows = within(builtIn).getAllByRole('listitem');
    const customRows = within(custom).getAllByRole('listitem');
    expect(lists).toHaveLength(2);
    expect(tabbable(builtInRows)).toHaveLength(1);
    expect(tabbable(customRows)).toEqual([]);
    for (const row of customRows) {
      expect(row).not.toHaveAttribute('tabindex');
      expect(row).not.toHaveAttribute('aria-labelledby');
    }
    fireEvent.pointerOver(customRows[0], {pointerType: 'mouse'});
    expect(probe.current!.store.getSources()).toEqual([]);
  });

  it('highlights by default: a legend config that sets nothing takes the series behavior', async () => {
    const {rows} = await renderLegend({legend: {position: 'top'}});
    expect(tabbable(rows)).toHaveLength(1);
  });

  it('removes its tab stop when the highlight stops applying', async () => {
    const user = userEvent.setup();
    const {rerender, probe} = await renderLegend();
    await user.tab();
    rerender(
      <Chart
        data={data}
        xKey="x"
        series={threeLines()}
        legend={{highlightBehavior: 'none'}}>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    const rows = within(
      screen.getByRole('list', {name: 'Chart legend'}),
    ).getAllByRole('listitem');
    expect(tabbable(rows)).toEqual([]);
    expect(probe.current!.store.getSources()).toEqual([]);
  });

  it('keeps every item’s classes while a series is highlighted', async () => {
    const {rows} = await renderLegend();
    const before = rows.map(row => row.outerHTML);
    fireEvent.pointerOver(rows[1], {pointerType: 'mouse'});
    expect(rows.map(row => row.outerHTML)).toEqual(before);
  });

  it('keeps one tab stop and follows the focus model over 6 seeded key sequences on 2 to 12 items', async () => {
    function seededRandom(seed: number): () => number {
      let state = seed >>> 0;
      return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    const KEYS = [
      'ArrowRight',
      'ArrowLeft',
      'ArrowDown',
      'ArrowUp',
      'Home',
      'End',
      'Escape',
      'Tab',
      'ShiftTab',
    ];
    let entries = 0;
    let restartsAfterEscape = 0;
    let rtlHorizontalMoves = 0;
    let wraps = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const rnd = seededRandom(seed);
      const count = 2 + Math.floor(rnd() * 11);
      const rtl = rnd() < 0.4;
      const series = Array.from({length: count}, (_, i) =>
        line(`k${i}`, {label: `L${i}`}),
      );
      const rowsData = [
        {x: 'a', ...Object.fromEntries(series.map((_, i) => [`k${i}`, i]))},
      ];
      const probe: Probe = {current: null};
      const user = userEvent.setup();
      const view = render(
        <div>
          <button type="button">before</button>
          <Chart data={rowsData} xKey="x" series={series} legend>
            <HighlightProbe probe={probe} />
          </Chart>
          <button type="button">after</button>
        </div>,
      );
      await act(async () => {});
      const legendList = screen.getByRole('list', {name: 'Chart legend'});
      if (rtl) {
        legendList.setAttribute('dir', 'rtl');
      }
      const rows = within(legendList).getAllByRole('listitem');
      // The model: the focused item (or none), the last focused item, and
      // whether a focus source is active.
      let focused: number | null = null;
      let last = 0;
      let source = false;
      screen.getByRole('button', {name: 'before'}).focus();
      const steps = 4 + Math.floor(rnd() * 20);
      for (let s = 0; s < steps; s++) {
        // The first key enters from the button before the legend.
        const key = s === 0 ? 'Tab' : KEYS[Math.floor(rnd() * KEYS.length)];
        const where = `seed ${seed} items ${count} rtl ${rtl} step ${s} ${key}`;
        if (key === 'Tab' || key === 'ShiftTab') {
          await user.tab({shift: key === 'ShiftTab'});
          if (focused != null) {
            // One tab stop: Tab or Shift+Tab leaves the items at once.
            focused = null;
            source = false;
          } else if (rows.includes(document.activeElement as HTMLElement)) {
            // Tab order is the browser's; entering must land on the item
            // focused last, which the checks below hold it to.
            focused = last;
            source = true;
            entries++;
          }
        } else if (focused != null) {
          await user.keyboard(`{${key}}`);
          const next = (focused + 1) % count;
          const prev = (focused - 1 + count) % count;
          const moves: Record<string, number> = {
            ArrowRight: rtl ? prev : next,
            ArrowLeft: rtl ? next : prev,
            ArrowDown: next,
            ArrowUp: prev,
            Home: 0,
            End: count - 1,
          };
          if (key === 'Escape') {
            source = false;
          } else {
            if (!source) {
              restartsAfterEscape++;
            }
            if (rtl && (key === 'ArrowLeft' || key === 'ArrowRight')) {
              rtlHorizontalMoves++;
            }
            if (
              (focused === count - 1 && moves[key] === 0 && key !== 'Home') ||
              (focused === 0 && moves[key] === count - 1 && key !== 'End')
            ) {
              wraps++;
            }
            focused = moves[key];
            last = focused;
            source = true;
          }
        } else {
          continue;
        }
        const stops = rows.filter(row => row.getAttribute('tabindex') === '0');
        expect(stops, where).toHaveLength(1);
        expect(stops[0], where).toBe(rows[last]);
        expect(
          focused == null
            ? !rows.includes(document.activeElement as HTMLElement)
            : document.activeElement === rows[focused],
          where,
        ).toBe(true);
        const focusSources = probe
          .current!.store.getSources()
          .filter(x => x.kind === 'focus');
        expect(
          focusSources.map(x => x.item),
          where,
        ).toEqual(
          source && focused != null ? [probe.current!.items![focused].key] : [],
        );
      }
      view.unmount();
    }
    // The generator must reach each partition, not only simple cases.
    expect(entries).toBeGreaterThanOrEqual(2);
    expect(restartsAfterEscape).toBeGreaterThanOrEqual(2);
    expect(rtlHorizontalMoves).toBeGreaterThanOrEqual(2);
    expect(wraps).toBeGreaterThanOrEqual(2);
  }, 30_000);
});
