// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useEffect, useRef} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {expect, waitFor} from 'storybook/test';
import * as stylex from '@stylexjs/stylex';
import {
  Chart,
  bar,
  line,
  ChartGrid,
  ChartAxis,
  currency,
  type ChartTooltipProps,
  type TooltipSeriesValue,
} from '@astryxdesign/charts';
import {
  defineTheme,
  MediaTheme,
  Text,
  Theme,
  useLocale,
  VStack,
} from '@astryxdesign/core';
import {
  colorVars,
  radiusVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {monthlyData, monthlyRevenueData} from './_data';

const styles = stylex.create({
  modal: {
    inlineSize: 720,
    maxInlineSize: 'calc(100vw - 32px)',
    padding: spacingVars['--spacing-4'],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colorVars['--color-border'],
    borderRadius: radiusVars['--radius-container'],
    backgroundColor: colorVars['--color-background-surface'],
  },
  tallPage: {
    minBlockSize: '250vh',
  },
});

const modalLayeringTheme = defineTheme({
  name: 'chart-tooltip-modal-test',
  tokens: {'--color-accent': '#7c3aed'},
});

/**
 * These examples show the chart's grouped tooltip, which lists the values at
 * the x position nearest the pointer: the default card, a custom card body, and
 * the hover indicator and hover dot options. Turn it on with the `tooltip` prop
 * of `Chart`. See the bare-value card for one primary series and grouped rows
 * for comparison.
 */
const meta: Meta<typeof Chart> = {
  title: 'Charts/Chrome/Tooltip',
  component: Chart,
  tags: ['autodocs'],
  parameters: {controls: {disable: true}},
};
export default meta;

type TooltipOptions = Pick<
  ChartTooltipProps,
  'placement' | 'hoverIndicator' | 'showHoverDots'
>;

function TooltipChart({
  showLineDots = false,
  tooltip = true,
}: {
  showLineDots?: boolean;
  tooltip?: true | TooltipOptions;
}) {
  const locale = useLocale();
  return (
    <Chart
      data={monthlyData}
      xKey="month"
      series={[
        bar('revenue', {
          color: dataVars['--color-data-categorical-blue'],
          label: 'Revenue',
          stack: 'x',
        }),
        bar('costs', {
          color: dataVars['--color-data-categorical-red'],
          label: 'Costs',
          stack: 'x',
        }),
        line('trend', {
          color: dataVars['--color-data-categorical-orange'],
          label: 'Trend',
          dots: showLineDots,
        }),
      ]}
      tooltip={tooltip}
      grid={<ChartGrid />}
      axes={
        <>
          <ChartAxis position="bottom" />
          <ChartAxis position="left" formatTick={currency('$', locale)} />
        </>
      }
      height={320}
    />
  );
}

/** Hover the chart: a grouped tooltip shows every series value at that x, with a
 *  column highlight for bars and hover dots on lines. Today `placement`
 *  defaults to `'auto'`, which prefers the right of the hovered x and flips
 *  left at the viewport edge; `'right'` and `'left'` prefer that side, and
 *  `'top'` centers the card on the hovered x above the plot's top edge. Every
 *  placement uses the plot's top edge as its vertical origin before the card
 *  is clamped to the viewport, so a preferred side is not guaranteed after
 *  clamping, and a card larger than the viewport is not kept inside it. What
 *  placement should mean is ChartTooltip open question OQ1. */
export const Default: StoryObj<Required<TooltipOptions>> = {
  args: {placement: 'auto', hoverIndicator: true, showHoverDots: true},
  argTypes: {
    placement: {
      control: 'inline-radio',
      options: ['auto', 'right', 'left', 'top'],
    },
    hoverIndicator: {control: 'boolean'},
    showHoverDots: {control: 'boolean'},
  },
  parameters: {
    controls: {
      disable: false,
      include: ['placement', 'hoverIndicator', 'showHoverDots'],
    },
  },
  render: args => <TooltipChart tooltip={args} />,
  play: async ({canvasElement}) => {
    const hoveredMonth = 'Apr';
    const datum = monthlyData.find(row => row.month === hoveredMonth);
    expect(datum).toEqual({month: 'Apr', revenue: 61, costs: 38, trend: 48});
    const expectedText = ['Apr', 'Revenue', '61', 'Costs', '38', 'Trend', '48'];

    const getEventSurface = () =>
      canvasElement.querySelector<SVGRectElement>(
        'svg rect[fill="transparent"]',
      );
    const getMonthTick = () =>
      Array.from(
        canvasElement.querySelectorAll<SVGTextElement>(
          'g[aria-label="bottom axis"] text',
        ),
      ).find(tick => tick.textContent === hoveredMonth);
    const getTooltip = () =>
      canvasElement.querySelector<HTMLElement>('[role="tooltip"]');
    const isTooltipOpen = () =>
      getTooltip()?.parentElement?.matches(':popover-open') ?? false;
    const tooltipText = () =>
      Array.from(getTooltip()?.querySelectorAll('*') ?? [])
        .filter(
          element =>
            element.childElementCount === 0 && element.textContent?.trim(),
        )
        .map(element => element.textContent?.trim());

    // The tooltip host renders only after the tooltip subscribes to the
    // chart's pointer events. A pointer move before that is lost.
    await waitFor(() => {
      expect(getEventSurface()?.getBoundingClientRect().width).toBeGreaterThan(
        0,
      );
      expect(getMonthTick()).toBeDefined();
      expect(getTooltip()).not.toBeNull();
    });
    const eventSurface = getEventSurface();
    const monthTick = getMonthTick();
    if (!eventSurface || !monthTick) {
      throw new Error('Chart event surface or axis tick is missing');
    }

    const tickRect = monthTick.getBoundingClientRect();
    const plotRect = eventSurface.getBoundingClientRect();
    const x = tickRect.left + tickRect.width / 2;
    const y = plotRect.top + plotRect.height / 2;
    // A real pointer reaches the layer only if nothing painted above it,
    // such as the hover highlight, takes the hit.
    const pointerTarget = () => {
      const hit = canvasElement.ownerDocument.elementFromPoint(x, y);
      return hit === eventSurface
        ? 'chart pointer layer'
        : `<${hit?.tagName ?? 'nothing'}>`;
    };

    expect(isTooltipOpen()).toBe(false);
    expect(pointerTarget()).toBe('chart pointer layer');

    eventSurface.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: x,
        clientY: y,
        pointerType: 'mouse',
      }),
    );
    await waitFor(() => {
      expect(isTooltipOpen()).toBe(true);
      expect(tooltipText()).toEqual(expectedText);
    });
    expect(pointerTarget()).toBe('chart pointer layer');

    // React derives onPointerLeave from pointerout and its relatedTarget.
    eventSurface.dispatchEvent(
      new PointerEvent('pointerout', {
        bubbles: true,
        relatedTarget: canvasElement.ownerDocument.body,
        pointerType: 'mouse',
      }),
    );
    await waitFor(() => {
      expect(isTooltipOpen()).toBe(false);
      expect(tooltipText()).toEqual([]);
    });
  },
};

/** Support tickets a help desk opened and resolved on each day of one week. */
const SUPPORT_TICKETS_BY_DAY = [
  {day: 'Mon', opened: 142, resolved: 128},
  {day: 'Tue', opened: 156, resolved: 149},
  {day: 'Wed', opened: 131, resolved: 140},
  {day: 'Thu', opened: 148, resolved: 151},
  {day: 'Fri', opened: 119, resolved: 133},
  {day: 'Sat', opened: 54, resolved: 61},
  {day: 'Sun', opened: 47, resolved: 50},
];

function SupportTicketsChart({
  tooltip,
}: {
  tooltip: Omit<ChartTooltipProps, 'series'>;
}) {
  return (
    <Chart
      data={SUPPORT_TICKETS_BY_DAY}
      xKey="day"
      series={[
        bar('opened', {label: 'Opened'}),
        line('resolved', {label: 'Resolved'}),
      ]}
      title="Support tickets per day"
      subtitle="Tickets opened and resolved, one week"
      legend
      tooltip={tooltip}
      grid={<ChartGrid />}
      axes={
        <>
          <ChartAxis position="bottom" />
          <ChartAxis position="left" />
        </>
      }
      height={320}
    />
  );
}

function BacklogTooltip({
  day,
  rows,
}: {
  day: unknown;
  rows: TooltipSeriesValue[];
}) {
  const valueOf = (key: string) =>
    Number(rows.find(row => row.key === key)?.value);
  const opened = valueOf('opened');
  const resolved = valueOf('resolved');
  const change = opened - resolved;
  return (
    <VStack gap={1}>
      <Text type="body" weight="semibold">
        {String(day)}
      </Text>
      <Text type="supporting">Opened: {opened}</Text>
      <Text type="supporting">Resolved: {resolved}</Text>
      <Text type="supporting" weight="semibold">
        Backlog change: {change > 0 ? `+${change}` : change}
      </Text>
    </VStack>
  );
}

/**
 * `tooltip.render` replaces the card body. It gets the hovered x value and one
 * row per visible series, so the card can show a value the default card
 * cannot. Here it adds the backlog change: tickets opened minus tickets
 * resolved.
 *
 * To check: hover Wed. The card reads "Wed", "Opened: 131", "Resolved: 140" and
 * "Backlog change: -9", with no color swatches.
 */
export const CustomRender: StoryObj = {
  render: () => (
    <SupportTicketsChart
      tooltip={{
        render: (day, rows) => <BacklogTooltip day={day} rows={rows} />,
      }}
    />
  ),
  parameters: {controls: {disable: true}},
};

/**
 * `tooltip.hoverIndicator: false` removes the mark at the hovered x. A chart
 * with bars draws a soft column highlight there; a chart without bars draws a
 * vertical line. The card and the hover dots stay.
 *
 * To check: hover any day. The card and the ring on the Resolved line appear,
 * but the column behind the bar is not shaded.
 */
export const HoverIndicatorOff: StoryObj = {
  render: () => <SupportTicketsChart tooltip={{hoverIndicator: false}} />,
  parameters: {controls: {disable: true}},
};

/**
 * `tooltip.showHoverDots: false` removes the ring that marks the hovered point.
 * Eligible points on line, area, dot and candlestick marks get a ring; bars,
 * annotation marks and a missing value never do. The card and the column
 * highlight stay.
 *
 * To check: hover any day. The card and the shaded column appear, but the
 * Resolved line has no ring at that day.
 */
export const HoverDotsOff: StoryObj = {
  render: () => <SupportTicketsChart tooltip={{showHoverDots: false}} />,
  parameters: {controls: {disable: true}},
};

function ModalLayeringFixture() {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  return (
    <Theme theme={modalLayeringTheme} mode="light">
      <MediaTheme mode="dark">
        <dialog
          ref={dialogRef}
          aria-label="Chart tooltip layering test"
          {...stylex.props(styles.modal)}>
          <TooltipChart showLineDots />
        </dialog>
      </MediaTheme>
    </Theme>
  );
}

/**
 * Keeps the chart inside nested Theme/MediaTheme scopes and a native modal,
 * then opens its tooltip after the modal. The play assertions prove the host
 * stays in those scopes, remains continuously open across content-bearing
 * points, and becomes a later browser top-layer entry rather than a high-z-index
 * portal hidden behind the dialog.
 */
export const ModalLayering: StoryObj = {
  // The fixture opens a native modal on mount. On the Docs page that modal
  // would cover the page and make the other stories inert.
  tags: ['!autodocs'],
  render: () => <ModalLayeringFixture />,
  play: async ({canvasElement}) => {
    const dialog = canvasElement.querySelector('dialog');
    await waitFor(() => expect(dialog?.matches(':modal')).toBe(true));

    const getEventSurface = () =>
      canvasElement.querySelector<SVGRectElement>(
        'svg rect[fill="transparent"]',
      );
    const getTooltip = () =>
      document.querySelector<HTMLElement>('[role="tooltip"]');
    await waitFor(() => {
      expect(getEventSurface()).not.toBeNull();
      expect(getTooltip()).not.toBeNull();
    });
    const eventSurface = getEventSurface();
    const tooltip = getTooltip();
    if (!eventSurface || !tooltip) {
      throw new Error('Chart event surface or tooltip did not render');
    }

    const layer = tooltip.parentElement;
    if (!layer) {
      throw new Error('Chart tooltip Layer host did not render');
    }
    const toggleStates: string[] = [];
    const recordToggle = (event: Event) => {
      toggleStates.push((event as ToggleEvent).newState);
    };
    layer.addEventListener('beforetoggle', recordToggle);

    await waitFor(() => {
      expect(eventSurface.getBoundingClientRect().width).toBeGreaterThan(0);
      expect(
        canvasElement.querySelectorAll<SVGCircleElement>(
          'svg g[clip-path] circle',
        ).length,
      ).toBeGreaterThanOrEqual(2);
    });
    const points = canvasElement.querySelectorAll<SVGCircleElement>(
      'svg g[clip-path] circle',
    );
    const eventRect = eventSurface.getBoundingClientRect();
    const moveTo = (point: SVGCircleElement) => {
      const pointRect = point.getBoundingClientRect();
      eventSurface.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: pointRect.left + pointRect.width / 2,
          clientY: eventRect.top + eventRect.height / 2,
          pointerType: 'mouse',
        }),
      );
    };

    moveTo(points[0]);
    await waitFor(() => {
      expect(tooltip.textContent).toContain('Jan');
      expect(layer.matches(':popover-open')).toBe(true);
    });
    expect(toggleStates).toEqual(['open']);

    moveTo(points[1]);
    await waitFor(() => {
      expect(tooltip.textContent).toContain('Feb');
      expect(layer.matches(':popover-open')).toBe(true);
    });
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

    expect(toggleStates).toEqual(['open']);
    expect(dialog?.matches(':modal')).toBe(true);
    expect(
      layer.closest('[data-astryx-theme="chart-tooltip-modal-test"]'),
    ).not.toBeNull();
    expect(layer.closest('[data-astryx-media="dark"]')).not.toBeNull();
    expect(getComputedStyle(layer).zIndex).toBe('auto');
    const layerRect = layer.getBoundingClientRect();
    expect(layerRect.width).toBeGreaterThan(0);
    expect(layerRect.height).toBeGreaterThan(0);
    layer.removeEventListener('beforetoggle', recordToggle);
  },
};

/**
 * In the default card, one resolved row on a chart with a single primary
 * series shows the x value as its heading and a bare value below it, with no
 * series label and no color swatch. There is only one value to read, so there
 * are no rows to tell apart. A chart with two or more primary series labels
 * every row, as in Default, even when only one of its rows resolves at the
 * hovered x. Utility marks, such as a reference line, do not count as primary
 * series. The series still sets the value format, here `currency('$')`. This
 * is a fixed example, so its controls are off.
 *
 * To check: hover Apr. The card reads "Apr" and "$95.8K", with no "Revenue"
 * label and no swatch.
 */
export const SingleSeries: StoryObj = {
  name: 'Single series',
  render: () => (
    <Chart
      data={monthlyRevenueData}
      xKey="month"
      series={[
        line('revenue', {
          label: 'Revenue',
          formatValue: currency('$'),
        }),
      ]}
      title="Monthly revenue"
      subtitle="US dollars, January to December"
      tooltip
      grid={<ChartGrid />}
      axes={
        <>
          <ChartAxis position="bottom" />
          <ChartAxis position="left" formatTick={currency('$')} />
        </>
      }
      height={320}
    />
  ),
  parameters: {controls: {disable: true}},
};

/**
 * On a touch screen, a press on the plot selects the column under it at once,
 * a sideways drag moves the selection, and the card and the column highlight
 * stay after the finger lifts. A vertical swipe on the plot scrolls the page,
 * which the tall page here allows. A press outside the plot, on the card, or
 * a second tap on the same column ends the selection, and so do Escape and a
 * page scroll.
 *
 * To check on a phone: tap Mar. The card stays after the lift. Drag sideways
 * to Jun, lift, then tap the card: it closes. Tap Apr, then swipe up on the
 * plot: the page scrolls and the card closes.
 */
export const TouchSelection: StoryObj = {
  name: 'Touch selection',
  // The tall page that lets a vertical swipe scroll would stretch the Docs
  // page.
  tags: ['!autodocs'],
  render: () => (
    <div {...stylex.props(styles.tallPage)}>
      <VStack gap={4}>
        <Text>Tap a column, drag sideways, then lift.</Text>
        <TooltipChart />
      </VStack>
    </div>
  ),
  parameters: {controls: {disable: true}},
};
