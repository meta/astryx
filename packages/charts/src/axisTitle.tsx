// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file axisTitle.tsx
 * @input Chart's bottom and left axis titles, its plot inset and plot size
 * @output Exports the inset with the title allowance (`addTitleAllowance`),
 *   the titles' description entries (`axisTitleEntries`), their fit
 *   (`fitAxisTitles`), `AxisTitles`, which draws each title in its allowance,
 *   and `AxisTitleTargets`, a `TruncationTarget` for each shortened title
 * @position Private to Chart. Chart adds the allowance to its inset, renders
 *   `AxisTitles` in its plot frame and `AxisTitleTargets` after its SVG, and
 *   lists the entries in the SVG's description.
 */

import * as stylex from '@stylexjs/stylex';
import {cutTextDirection} from '@astryxdesign/core/internal/text-direction';
import {colorVars} from '@astryxdesign/core/theme/tokens.stylex';
import {fitText, type FittedText} from './internal/textFit';
import {
  SvgTruncationTarget,
  TruncationTarget,
  type TruncationTargetBox,
} from './internal/TruncationTarget';
import type {ChartMargin} from './types';

/**
 * Room for one line of title text outside an edge's base inset, in px. A
 * shortened title's target is as deep as the allowance. Its center line sits
 * 12px from the base inset. A target can be shorter than 24px along its edge,
 * for one character and an ellipsis. It then meets the WCAG 2.5.8 spacing
 * exception: a 24px circle on its center reaches no plot and no other target.
 */
export const AXIS_TITLE_ALLOWANCE = 24;

const AXIS_TITLE_FONT_SIZE = 12;

export interface AxisTitles {
  readonly bottom?: string;
  readonly left?: string;
}

export interface AxisTitleEntry {
  readonly edge: 'bottom' | 'left';
  /** The localized entry, such as "Left axis: Revenue (USD)". */
  readonly text: string;
}

/**
 * What a selected title draws, in the direction of its full text. A title
 * with no direction of its own follows the page.
 */
interface FittedAxisTitle extends FittedText {
  readonly direction: 'ltr' | 'rtl' | undefined;
}

/** What each selected title draws; null when no glyph fits. */
export interface AxisTitleFit {
  readonly bottom: FittedAxisTitle | null;
  readonly left: FittedAxisTitle | null;
}

const styles = stylex.create({
  title: {
    fill: colorVars['--color-text-secondary'],
    fontSize: AXIS_TITLE_FONT_SIZE,
    unicodeBidi: 'isolate',
  },
});

/** Adds the title allowance to the base inset of each edge with a title. */
export function addTitleAllowance(
  base: ChartMargin,
  titles: AxisTitles,
): ChartMargin {
  if (!titles.bottom && !titles.left) {
    return base;
  }
  return {
    ...base,
    bottom: base.bottom + (titles.bottom ? AXIS_TITLE_ALLOWANCE : 0),
    left: base.left + (titles.left ? AXIS_TITLE_ALLOWANCE : 0),
  };
}

/**
 * The description entries of the selected titles, bottom then left. Each
 * gives the full title, whether or not it fits its edge.
 */
export function axisTitleEntries(
  titles: AxisTitles,
  entryText: (edge: 'bottom' | 'left', title: string) => string,
): AxisTitleEntry[] {
  const entries: AxisTitleEntry[] = [];
  if (titles.bottom) {
    entries.push({edge: 'bottom', text: entryText('bottom', titles.bottom)});
  }
  if (titles.left) {
    entries.push({edge: 'left', text: entryText('left', titles.left)});
  }
  return entries;
}

/**
 * Fits each selected title to the plot's extent on its edge: the bottom
 * title to the plot width, the left title to the plot height.
 */
export function fitAxisTitles(
  titles: AxisTitles,
  width: number,
  height: number,
): AxisTitleFit {
  return {
    bottom: titles.bottom ? fitAxisTitle(titles.bottom, width) : null,
    left: titles.left ? fitAxisTitle(titles.left, height) : null,
  };
}

// The full title, not the drawn prefix, decides the direction, by Core's
// rule for a label that cuts its own text: a title with no right-to-left
// letter reads left to right, one whose letters are all right-to-left reads
// right to left, and one that mixes both follows the page. So a prefix of
// digits before Arabic text still reads right to left.
function fitAxisTitle(title: string, length: number): FittedAxisTitle | null {
  const fitted = fitText(title, length, AXIS_TITLE_FONT_SIZE);
  return fitted && {...fitted, direction: cutTextDirection(title).dir};
}

// The center line of each allowance, relative to the plot origin.
const bottomCenter = (margin: ChartMargin, height: number) =>
  height + margin.bottom - AXIS_TITLE_ALLOWANCE / 2;
const leftCenter = (margin: ChartMargin) =>
  -(margin.left - AXIS_TITLE_ALLOWANCE / 2);

/**
 * Draws the bottom and left titles in their allowances, relative to the plot
 * origin. The bottom title runs horizontally and the left title reads bottom
 * to top, each centered on the plot's extent along its edge. A shortened
 * title also gets its target for browsers without CSS anchor positioning.
 */
export function AxisTitles({
  titles,
  fit,
  margin,
  width,
  height,
}: {
  titles: AxisTitles;
  fit: AxisTitleFit;
  /** The plot inset, with the allowance. */
  margin: ChartMargin;
  /** The plot width. */
  width: number;
  /** The plot height. */
  height: number;
}) {
  // The SVG targets render in this plot-origin group; their boxes are from
  // the SVG's top left corner.
  const inPlot = (box: TruncationTargetBox): TruncationTargetBox => ({
    ...box,
    x: box.x - margin.left,
    y: box.y - margin.top,
  });
  if (fit.bottom == null && fit.left == null) {
    return null;
  }
  // The description gives each full title, so the drawn text, which
  // the fit can shorten, stays out of the accessibility tree.
  return (
    <g aria-hidden="true">
      {fit.bottom != null && (
        <text
          x={width / 2}
          y={bottomCenter(margin, height)}
          direction={fit.bottom.direction}
          textAnchor="middle"
          dominantBaseline="central"
          {...stylex.props(styles.title)}>
          {fit.bottom.text}
        </text>
      )}
      {fit.left != null && (
        <text
          transform={`translate(${leftCenter(margin)},${height / 2}) rotate(-90)`}
          direction={fit.left.direction}
          textAnchor="middle"
          dominantBaseline="central"
          {...stylex.props(styles.title)}>
          {fit.left.text}
        </text>
      )}
      {fit.bottom?.isShortened && titles.bottom && (
        <SvgTruncationTarget
          key="bottom-target"
          text={titles.bottom}
          box={inPlot(bottomBox(fit.bottom, margin, width, height))}
        />
      )}
      {fit.left?.isShortened && titles.left && (
        <SvgTruncationTarget
          key="left-target"
          text={titles.left}
          box={inPlot(leftBox(fit.left, margin, height))}
        />
      )}
    </g>
  );
}

/**
 * A target over each shortened title, placed on the SVG that `anchorName`
 * names. A title drawn in full or with no glyph has none.
 */
export function AxisTitleTargets({
  anchorName,
  titles,
  fit,
  margin,
  width,
  height,
}: {
  /** The CSS anchor name of the chart's SVG. */
  anchorName: string;
  titles: AxisTitles;
  fit: AxisTitleFit;
  /** The plot inset, with the allowance. */
  margin: ChartMargin;
  /** The plot width. */
  width: number;
  /** The plot height. */
  height: number;
}) {
  return (
    <>
      {fit.bottom?.isShortened && titles.bottom && (
        <TruncationTarget
          key="bottom"
          anchorName={anchorName}
          text={titles.bottom}
          box={bottomBox(fit.bottom, margin, width, height)}
        />
      )}
      {fit.left?.isShortened && titles.left && (
        <TruncationTarget
          key="left"
          anchorName={anchorName}
          text={titles.left}
          box={leftBox(fit.left, margin, height)}
        />
      )}
    </>
  );
}

function bottomBox(
  fitted: FittedAxisTitle,
  margin: ChartMargin,
  width: number,
  height: number,
): TruncationTargetBox {
  return {
    x: margin.left + width / 2 - fitted.width / 2,
    y: margin.top + bottomCenter(margin, height) - AXIS_TITLE_ALLOWANCE / 2,
    width: fitted.width,
    height: AXIS_TITLE_ALLOWANCE,
  };
}

function leftBox(
  fitted: FittedAxisTitle,
  margin: ChartMargin,
  height: number,
): TruncationTargetBox {
  return {
    x: margin.left + leftCenter(margin) - AXIS_TITLE_ALLOWANCE / 2,
    y: margin.top + height / 2 - fitted.width / 2,
    width: AXIS_TITLE_ALLOWANCE,
    height: fitted.width,
  };
}
