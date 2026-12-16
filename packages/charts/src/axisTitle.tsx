// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file axisTitle.tsx
 * @input Chart's bottom and left axis titles, its plot inset, the title
 *   allowance and the plot size
 * @output Exports `AxisTitles`, which draws each title in its allowance, and
 *   `AxisTitleTargets`, a `TruncationTarget` for each shortened title
 * @position Private to Chart, which loads this module only for a chart with a
 *   title, so a chart without one does not download it. Chart adds the
 *   allowance to its inset and lists the titles in the SVG's description
 *   itself, then renders `AxisTitles` in its plot frame and
 *   `AxisTitleTargets` after its SVG.
 */

import * as stylex from '@stylexjs/stylex';
import {firstStrongDirection} from '@astryxdesign/core/internal/line-clamp';
import {colorVars} from '@astryxdesign/core/theme/tokens.stylex';
import {fitText, type FittedText} from './internal/textFit';
import {
  SvgTruncationTarget,
  TruncationTarget,
  type TruncationTargetBox,
} from './internal/TruncationTarget';
import type {ChartMargin} from './types';

const AXIS_TITLE_FONT_SIZE = 12;

export interface AxisTitleText {
  readonly bottom?: string;
  readonly left?: string;
}

interface AxisTitleGeometry {
  titles: AxisTitleText;
  /** The plot inset, with the allowance. */
  margin: ChartMargin;
  /** The depth of each titled edge's allowance, in px. */
  allowance: number;
  /** The plot width. */
  width: number;
  /** The plot height. */
  height: number;
}

/** What a selected title draws, in the direction of its full text. */
interface FittedAxisTitle extends FittedText {
  readonly direction: 'ltr' | 'rtl';
}

/** What each selected title draws; null when no glyph fits. */
interface AxisTitleFit {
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

/**
 * Fits each selected title to the plot's extent on its edge: the bottom
 * title to the plot width, the left title to the plot height.
 */
function fitAxisTitles(
  titles: AxisTitleText,
  width: number,
  height: number,
): AxisTitleFit {
  return {
    bottom: titles.bottom ? fitAxisTitle(titles.bottom, width) : null,
    left: titles.left ? fitAxisTitle(titles.left, height) : null,
  };
}

// The first strong character of the full title, not of the drawn prefix,
// decides the direction, so a prefix of digits before Arabic text still
// reads right to left. A title with no strong character reads left to right.
// The ellipsis then lands at the end of the text on a page of either
// direction.
function fitAxisTitle(title: string, length: number): FittedAxisTitle | null {
  const fitted = fitText(title, length, AXIS_TITLE_FONT_SIZE);
  return fitted && {...fitted, direction: firstStrongDirection(title) ?? 'ltr'};
}

// The center line of each allowance, relative to the plot origin.
const bottomCenter = ({margin, allowance, height}: AxisTitleGeometry) =>
  height + margin.bottom - allowance / 2;
const leftCenter = ({margin, allowance}: AxisTitleGeometry) =>
  -(margin.left - allowance / 2);

/**
 * Draws the bottom and left titles in their allowances, relative to the plot
 * origin. The bottom title runs horizontally and the left title reads bottom
 * to top, each centered on the plot's extent along its edge. A shortened
 * title also gets its target for browsers without CSS anchor positioning.
 */
export function AxisTitles(geometry: AxisTitleGeometry) {
  const {titles, margin, width, height} = geometry;
  const fit = fitAxisTitles(titles, width, height);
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
          y={bottomCenter(geometry)}
          direction={fit.bottom.direction}
          textAnchor="middle"
          dominantBaseline="central"
          {...stylex.props(styles.title)}>
          {fit.bottom.text}
        </text>
      )}
      {fit.left != null && (
        <text
          transform={`translate(${leftCenter(geometry)},${height / 2}) rotate(-90)`}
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
          box={inPlot(bottomBox(fit.bottom, geometry))}
        />
      )}
      {fit.left?.isShortened && titles.left && (
        <SvgTruncationTarget
          key="left-target"
          text={titles.left}
          box={inPlot(leftBox(fit.left, geometry))}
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
  ...geometry
}: AxisTitleGeometry & {
  /** The CSS anchor name of the chart's SVG. */
  anchorName: string;
}) {
  const {titles, width, height} = geometry;
  const fit = fitAxisTitles(titles, width, height);
  return (
    <>
      {fit.bottom?.isShortened && titles.bottom && (
        <TruncationTarget
          key="bottom"
          anchorName={anchorName}
          text={titles.bottom}
          box={bottomBox(fit.bottom, geometry)}
        />
      )}
      {fit.left?.isShortened && titles.left && (
        <TruncationTarget
          key="left"
          anchorName={anchorName}
          text={titles.left}
          box={leftBox(fit.left, geometry)}
        />
      )}
    </>
  );
}

function bottomBox(
  fitted: FittedAxisTitle,
  geometry: AxisTitleGeometry,
): TruncationTargetBox {
  const {margin, allowance, width} = geometry;
  return {
    x: margin.left + width / 2 - fitted.width / 2,
    y: margin.top + bottomCenter(geometry) - allowance / 2,
    width: fitted.width,
    height: allowance,
  };
}

function leftBox(
  fitted: FittedAxisTitle,
  geometry: AxisTitleGeometry,
): TruncationTargetBox {
  const {margin, allowance, height} = geometry;
  return {
    x: margin.left + leftCenter(geometry) - allowance / 2,
    y: margin.top + height / 2 - fitted.width / 2,
    width: allowance,
    height: fitted.width,
  };
}
