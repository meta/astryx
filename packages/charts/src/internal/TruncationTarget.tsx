// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TruncationTarget.tsx
 * @input A box over shortened chart text, in the user units of the SVG that
 *   draws it, an optional turn for text drawn at an angle, the SVG's CSS
 *   anchor name, and that text in full
 * @output Exports `TruncationTarget`, a hidden hover and tap target after the
 *   SVG, and `SvgTruncationTarget`, the same target inside the SVG for
 *   browsers without CSS anchor positioning. Each shows the full text in
 *   Core's truncation tooltip.
 * @position Private to the chart text whose records admit it: axis titles
 *   and category axis labels. The caller draws the text, estimates its box,
 *   names the SVG as a CSS anchor, and renders both targets: CSS shows one
 *   of them.
 */

import {useRef, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {
  TruncationTooltip,
  useTruncationTooltipInterest,
} from '@astryxdesign/core/internal/line-clamp';

export interface TruncationTargetBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A turn of the target's box, for text drawn at an angle. */
export interface TruncationTargetRotation {
  /** Degrees, clockwise, as an SVG `rotate()` turns. */
  readonly angle: number;
  /** The center of the turn, from the box's top left corner. */
  readonly originX: number;
  readonly originY: number;
}

export interface TruncationTargetProps {
  /** The CSS anchor name of the SVG that draws the text, such as `--plot`. */
  readonly anchorName: string;
  /** The target's box, in CSS pixels from the SVG's top left corner. */
  readonly box: TruncationTargetBox;
  /** The turn of the box when the text draws at an angle. */
  readonly rotation?: TruncationTargetRotation;
  /** The full text that the tooltip shows. */
  readonly text: string;
}

export interface SvgTruncationTargetProps {
  /** The target's box, in the user units of the SVG element it renders in. */
  readonly box: TruncationTargetBox;
  /** The turn of the box when the text draws at an angle. */
  readonly rotation?: TruncationTargetRotation;
  /** The full text that the tooltip shows. */
  readonly text: string;
}

const ANCHOR_POSITIONING = '@supports (anchor-name: --a)';
const NO_ANCHOR_POSITIONING = '@supports not (anchor-name: --a)';

// Where CSS anchor positioning works, the target is an HTML box after the
// SVG, placed on the SVG with anchor(). The tooltip finds no anchor inside an
// SVG foreignObject. A positioned frame around the SVG would remount the SVG
// when a target comes and goes.
//
// Where anchor positioning does not work, the target is inside the SVG, over
// the text. The tooltip then opens unpositioned, as every layer does in such
// a browser.
//
// An SVG draws in physical coordinates, so the box uses physical offsets in
// both text directions. Each switch sets one property under one condition
// and none by default, so a later copy of the default rule cannot undo it.
const styles = stylex.create({
  anchored: {
    position: 'absolute',
    display: {
      default: null,
      [NO_ANCHOR_POSITIONING]: 'none',
    },
  },
  anchoredBox: (anchorName: string, box: TruncationTargetBox) => ({
    positionAnchor: anchorName,
    left: `calc(anchor(left) + ${box.x}px)`,
    top: `calc(anchor(top) + ${box.y}px)`,
    width: box.width,
    height: box.height,
  }),
  turned: (rotation: TruncationTargetRotation) => ({
    transform: `rotate(${rotation.angle}deg)`,
    transformOrigin: `${rotation.originX}px ${rotation.originY}px`,
  }),
  inSvgFrame: {
    pointerEvents: 'none',
  },
  inSvg: {
    display: 'block',
    pointerEvents: 'auto',
    width: '100%',
    height: '100%',
    visibility: {
      default: null,
      [ANCHOR_POSITIONING]: 'hidden',
    },
  },
});

/**
 * A target that a hovering pointer or a touch or pen tap uses to show the
 * full text. Core's truncation tooltip adds no description, so the target is
 * hidden from assistive technology and takes no focus: the caller gives the
 * full text to assistive technology another way.
 */
function Target({
  text,
  xstyle,
  frame,
}: {
  text: string;
  xstyle: stylex.StyleXStyles;
  frame: (content: ReactNode) => ReactNode;
}) {
  const targetRef = useRef<HTMLSpanElement | null>(null);
  const interest = useTruncationTooltipInterest(true, undefined, targetRef);
  // Inside an SVG the tooltip renders in the foreignObject too, so an
  // unportaled layer stays in HTML.
  return frame(
    <>
      <span
        ref={targetRef}
        aria-hidden="true"
        onPointerMove={interest.onPointerMove}
        onPointerLeave={interest.onPointerLeave}
        onPointerDown={interest.onPointerDown}
        {...stylex.props(xstyle)}
      />
      {interest.isWanted && (
        <TruncationTooltip
          anchorRef={targetRef}
          content={text}
          placement="above"
          interest={interest}
        />
      )}
    </>,
  );
}

const asIs = (content: ReactNode) => content;

/** The target after the SVG, where CSS anchor positioning works. */
export function TruncationTarget({
  anchorName,
  box,
  rotation,
  text,
}: TruncationTargetProps) {
  return (
    <Target
      text={text}
      xstyle={[
        styles.anchored,
        styles.anchoredBox(anchorName, box),
        rotation != null && rotation.angle !== 0 && styles.turned(rotation),
      ]}
      frame={asIs}
    />
  );
}

/** The target inside the SVG, where CSS anchor positioning does not work. */
export function SvgTruncationTarget({
  box,
  rotation,
  text,
}: SvgTruncationTargetProps) {
  return (
    <Target
      text={text}
      xstyle={styles.inSvg}
      frame={content => (
        <foreignObject
          x={box.x}
          y={box.y}
          width={box.width}
          height={box.height}
          transform={
            rotation != null && rotation.angle !== 0
              ? `rotate(${rotation.angle} ${box.x + rotation.originX} ${box.y + rotation.originY})`
              : undefined
          }
          {...stylex.props(styles.inSvgFrame)}>
          {content}
        </foreignObject>
      )}
    />
  );
}
