// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Slider.tsx
 * @input Uses React, useId, useRef, useCallback, useEffect, Field, useTooltip, VisuallyHidden, the touch presentation resolver and useSliderTouch (UISlider's touch tracking)
 * @output Exports Slider and its props. Unfilled marks share the track token. Modifier-only key presses do not restore the thumb focus ring. A drag belongs to the pointer that started it. The thumbs and the filled range travel by `translate` in container units, so moving them never lays out. Padding on the control moves no part. The value tooltip anchors to a box that layout places at the value. During a drag and its coast, the box keeps its place and the tooltip moves with the thumb by translate. A drag on a thumb is a pan for every pointer, tracked as UISlider does. Under a coarse primary pointer, each thumb's `::before` is its touch target. A finger's tap on the track sets the value on its lift. A mouse press on the track keeps the pointer handlers. Two coincident range thumbs separate toward the press or the first movement
 * @position Core implementation; consumed by index.ts, tested by Slider.test.tsx
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Slider/Slider.doc.mjs
 * - /packages/core/src/Slider/Slider.test.tsx
 * - /packages/core/src/Slider/index.ts
 * - /apps/storybook/stories/Slider.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/Slider/ (showcase blocks)
 */

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useCallback,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import {flushSync} from 'react-dom';
import {useCommittedRef} from '../hooks/useCommittedRef';
import * as stylex from '@stylexjs/stylex';
import {
  colorVars,
  spacingVars,
  radiusVars,
  durationVars,
  easeVars,
  typographyVars,
  typeScaleVars,
  borderVars,
} from '../theme/tokens.stylex';
import {Field} from '../Field/Field';
import {useTooltip} from '../Tooltip';
import {tooltipIdOf} from '../Tooltip/tooltipPresentInterest';
import {VisuallyHidden} from '../VisuallyHidden';
import type {InputStatus} from '../Field/types';
import {mergeProps, rtlStyles} from '../utils';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {withholdCallerHandlers} from '../utils/disabledInteraction';
import {joinAriaIDs} from '../utils/inputAria';
import {useInteractionModalityTracking} from '../utils/interactionModality';
import {isRtlElement} from '../hooks/isRtlElement';
import {
  type FieldInputBaseProps,
  useFieldInputStyling,
} from '../Field/fieldParts';
import type {SizeValue} from '../utils/types';
import {themeProps} from '../utils/themeProps';
import {isPrimaryClick} from '../utils/primaryClick';
import {useTouchPresentation} from '../utils/touchPresentation';
import {slider as UIKIT_SLIDER} from '../motion/uikit/slider';
import {
  useSliderTouch,
  type SliderTouchModel,
  type SliderTouchParts,
} from './useSliderTouch';

import {useMergedRefs} from '../hooks/useMergedRefs';
import {useResolvedRequired} from '../hooks/useResolvedRequired';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Slider/Slider.generated';

registerEnglishFallback(english);
// =============================================================================
// Types
// =============================================================================

export interface SliderBaseProps extends Omit<
  FieldInputBaseProps<HTMLDivElement>,
  'onChange'
> {
  /** Ref forwarded to the slider control element. */
  ref?: React.Ref<HTMLDivElement>;
  /** Label text for the slider (always rendered for accessibility). */
  label: string;
  /** Whether to visually hide the label (still accessible to screen readers). @default false */
  isLabelHidden?: boolean;
  /** Description text displayed below the label. */
  description?: string;
  /** Whether the slider is disabled. @default false */
  isDisabled?: boolean;
  /**
   * Explains why the slider is disabled. When set together with `isDisabled`,
   * the slider shows a tooltip with this text on hover and keyboard focus, and
   * the thumb is described by it, so the reason is discoverable by keyboard
   * and assistive technology. A disabled thumb stays focusable with
   * `aria-disabled` either way. Value changes stay blocked.
   *
   * Use this instead of wrapping a disabled slider in `Tooltip` — disabled
   * controls don't emit the pointer events an external tooltip needs.
   *
   * @example
   * ```
   * <Slider
   *   label="Volume"
   *   value={50}
   *   isDisabled
   *   disabledMessage="Volume is locked while sharing your screen"
   * />
   * ```
   */
  disabledMessage?: string;
  /** Whether the field is optional. @default false */
  isOptional?: boolean;
  /** Whether the field is required. @default false */
  isRequired?: boolean;
  /** Status indicator for the slider. */
  status?: InputStatus;
  /**
   * Width of the field. Numbers are treated as pixels, strings are used as-is
   * (e.g. `'100%'`). Sizes the whole field (label, control, and status) so they
   * stay aligned, unlike setting width via `xstyle`/`className`/`style`.
   */
  width?: SizeValue;
  /** Tooltip text to display in an info icon at the end of the label. */
  labelTooltip?: string;
  /** Minimum value. @default 0 */
  min?: number;
  /** Maximum value. @default 100 */
  max?: number;
  /** Step increment. @default 1 */
  step?: number;
  /** Orientation of the slider. @default "horizontal" */
  orientation?: 'horizontal' | 'vertical';
  /** Custom value formatting function for display and aria-valuetext. */
  formatValue?: (value: number) => string;
  /** How the current value is displayed. @default "tooltip" */
  valueDisplay?: 'tooltip' | 'text' | 'none';
  /** Tick marks at specified positions with optional labels. */
  marks?: {value: number; label?: string}[];
  /**
   * The HTML name attribute for form submissions. When set, the slider
   * renders hidden inputs carrying the current value (two in range mode,
   * matching how paired native range inputs submit).
   */
  htmlName?: string;
  /** Test ID for the root element. */
  'data-testid'?: string;
}

export interface SliderSingleProps extends SliderBaseProps {
  /** Current value (single thumb mode). */
  value: number;
  /**
   * Callback fired on each value step: through a pointer drag and a finger's
   * coast, at once on a mouse press on the track, from the lift of a finger's
   * or a pen's tap on the track, and on each keyboard step.
   */
  onChange?: (value: number) => void;
  /**
   * Callback fired at most once when an interaction ends, usually at a
   * pointer release (after a finger's coast or a track tap's spring settles)
   * or a completed keyboard step. An interaction that ends without setting a
   * value, or that a prop change interrupts, may report nothing.
   */
  onChangeEnd?: (value: number) => void;
}

export interface SliderRangeProps extends SliderBaseProps {
  /** Current value (range mode: [min, max]). */
  value: [number, number];
  /**
   * Callback fired on each value step: through a pointer drag and a finger's
   * coast, at once on a mouse press on the track, from the lift of a finger's
   * or a pen's tap on the track, and on each keyboard step.
   */
  onChange?: (value: [number, number]) => void;
  /**
   * Callback fired at most once when an interaction ends, usually at a
   * pointer release (after a finger's coast or a track tap's spring settles)
   * or a completed keyboard step. An interaction that ends without setting a
   * value, or that a prop change interrupts, may report nothing.
   */
  onChangeEnd?: (value: [number, number]) => void;
  /** Minimum number of steps between thumbs. */
  minStepsBetweenThumbs?: number;
}

export type SliderProps = SliderSingleProps | SliderRangeProps;

// =============================================================================
// Constants
// =============================================================================

const TRACK_SIZE = 4;
const THUMB_SIZE = 20;

/**
 * Where a thumb sits, as its progress along the travel (0 at `min`, 1 at
 * `max`), written inline on the thumb. CSS computes its translate from it
 * against the control's size, in container units. So moving the thumb
 * restyles and composites but never lays out, and the server renders the
 * right place. A value tooltip or text display still lays out as its text
 * changes.
 */
const THUMB_PROGRESS = '--_slider-progress';
/** A thumb's touch-target insets under a finger, which its `::before` draws. */
const HIT_INSET = {
  top: '--_slider-hit-top',
  bottom: '--_slider-hit-bottom',
  inlineStart: '--_slider-hit-start',
  inlineEnd: '--_slider-hit-end',
} as const;
/** Half a thumb: the inset of the thumb's travel at each end of the track. */
const THUMB_INSET_PX = THUMB_SIZE / 2;
/** The filled range's ends as progress, written inline on the fill parts. */
const FILL_START = '--_slider-fill-start';
const FILL_END = '--_slider-fill-end';

// The private progress properties a thumb and the fill parts publish inline.
type ThumbStyle = React.CSSProperties &
  Record<typeof THUMB_PROGRESS, number> &
  Partial<Record<(typeof HIT_INSET)[keyof typeof HIT_INSET], string>>;
type FillStyle = React.CSSProperties &
  Record<typeof FILL_START | typeof FILL_END, number>;
type AnchorStyle = React.CSSProperties & Record<typeof THUMB_PROGRESS, number>;
/** A thumb's value-tooltip anchor and the id of the tooltip it places. */
interface ValueAnchor {
  readonly element: HTMLElement;
  readonly tooltipId: string;
}

// =============================================================================
// Styles
// =============================================================================

// How far below the control's middle a horizontal mark label starts: 4px
// under the thumb's lower edge.
const MARK_LABEL_OFFSET = THUMB_SIZE / 2 + 4;

// The horizontal track's block size under a touch pointer (WCAG 2.5.8 AA).
const TOUCH_TRACK_MIN_BLOCK = 24;

const styles = stylex.create({
  sliderRow: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-2'],
  },
  trackContainer: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    flexGrow: 1,
    // Under a finger (a coarse primary pointer) the control leaves the browser
    // its pans. So a swipe from the track or across a thumb scrolls the page.
    // The gesture host narrows that per element from the recognizers attached
    // to it (a thumb's pan keeps its own axis) and never widens it. A held
    // thumb's pan locks text selection and the callout until the lift. A
    // mouse or a trackpad keeps the control's `none`.
    touchAction: {
      default: 'none',
      '@media (pointer: coarse)': 'manipulation',
    },
    // The control's text is never selectable. WebKit applies only the
    // prefixed property. So both are written. A held finger on the track
    // then starts no selection either. The gesture host's lock leaves this
    // always-on suppression as it is.
    WebkitUserSelect: 'none',
    userSelect: 'none',
    isolation: 'isolate',
  },
  // The horizontal track's preferred width where its container sizes to its
  // content: a text field's default box, from the same tokens. The sizer adds
  // to the max-content width only. So no container gets a new minimum, and a
  // container with its own width still sets the track's width.
  rowSizer: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    flexGrow: 1,
    minWidth: 0,
    height: 0,
    overflow: 'hidden',
    visibility: 'hidden',
    pointerEvents: 'none',
  },
  rowSizerBox: {
    boxSizing: 'content-box',
    minWidth: 0,
    height: 0,
    margin: 0,
    paddingBlock: 0,
    paddingInline: spacingVars['--spacing-2'],
    borderBlockWidth: 0,
    borderInlineWidth: borderVars['--border-width'],
    borderStyle: 'solid',
    fontFamily: typographyVars['--font-family-body'],
    fontSize: {
      default: typeScaleVars['--text-body-size'],
      '@media (pointer: coarse)': {
        '@supports (-webkit-touch-callout: none)': `max(1rem, ${typeScaleVars['--text-body-size']})`,
      },
    },
    lineHeight: typeScaleVars['--text-body-leading'],
  },
  // Every part of the control sits in this box, which fills the control's
  // padding box. So padding on the control (a theme rule, `controlStyle`)
  // moves no part. The thumbs and the fill travel in container units of it
  // (`cqi` / `cqb`). Its size never depends on its content.
  travelBox: {
    position: 'absolute',
    inset: 0,
    containerType: 'size',
  },
  // Where layout places a thumb at its value: the value tooltip's position
  // anchor. CSS anchor positioning reads the anchor's layout box, which the
  // thumb's `translate` does not move in every engine. So the tooltip anchors
  // here while hover and focus stay on the thumb. During a drag the anchor
  // keeps the place the drag held, and the tooltip moves with the thumb by
  // translate.
  valueAnchor: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    pointerEvents: 'none',
  },
  valueAnchorHorizontal: {
    top: `calc(50% - ${THUMB_SIZE / 2}px)`,
    insetInlineStart: `calc(var(${THUMB_PROGRESS}) * (100cqi - ${THUMB_SIZE}px))`,
  },
  valueAnchorVertical: {
    insetInlineStart: `calc(50% - ${THUMB_SIZE / 2}px)`,
    bottom: `calc(var(${THUMB_PROGRESS}) * (100cqb - ${THUMB_SIZE}px))`,
  },
  trackContainerHorizontal: {
    height: THUMB_SIZE,
    // The whole track is the tap target (a click anywhere on it moves the
    // slider), but it is only THUMB_SIZE (20px) tall — under the WCAG 2.5.8 AA
    // 24px minimum. Floor its block size to 24px on touch pointers only. The
    // rail and thumb center on 50%, so they stay put; only the invisible
    // tappable area grows. Desktop (fine pointer) is unchanged.
    minBlockSize: {
      default: null,
      '@media (pointer: coarse)': `${TOUCH_TRACK_MIN_BLOCK}px`,
    },
    width: '100%',
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
  },
  trackContainerVertical: {
    width: THUMB_SIZE,
    height: 160,
    // Same tap target, rotated: the vertical track is the thing you press, and
    // it is only THUMB_SIZE (20px) wide. `minBlockSize` above floors the
    // horizontal track's short axis; here the short axis is the inline one
    // (the block size is already 160px), so floor that instead. The rail,
    // fill, marks and thumb all center on the inline 50%, so they stay put;
    // only the invisible tappable area grows. Desktop is unchanged.
    minInlineSize: {
      default: null,
      '@media (pointer: coarse)': '24px',
    },
    flexDirection: 'column',
    justifyContent: 'center',
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
  },
  trackContainerDisabled: {
    opacity: 0.5,
    cursor: 'default',
  },
  track: {
    position: 'absolute',
    backgroundColor: colorVars['--color-track'],
    // Forced colors replace every fill with Canvas. The outline keeps the
    // rail visible, and hollow beside the solid filled range. A theme that
    // sets its own background keeps the outline.
    outlineWidth: {default: null, '@media (forced-colors: active)': '1px'},
    outlineStyle: {default: null, '@media (forced-colors: active)': 'solid'},
    outlineColor: {
      default: null,
      '@media (forced-colors: active)': 'CanvasText',
    },
    outlineOffset: {default: null, '@media (forced-colors: active)': '-1px'},
    borderRadius: radiusVars['--radius-full'],
  },
  trackDisabled: {
    outlineColor: {
      default: null,
      '@media (forced-colors: active)': 'GrayText',
    },
  },
  trackHorizontal: {
    insetInlineStart: 0,
    insetInlineEnd: 0,
    height: TRACK_SIZE,
    top: '50%',
    transform: 'translateY(-50%)',
  },
  trackVertical: {
    top: 0,
    bottom: 0,
    width: TRACK_SIZE,
  },
  // The filled range is a full-length bar moved into place inside two
  // clips, so it travels by translate alone. The clip has the track's shape
  // and rounds the start of a single slider's fill. The mover's start edge
  // cuts the fill at the range's start, and the fill's own end sits at the
  // range's end. Both ends of a range hide under its thumbs.
  fillClip: {
    position: 'absolute',
    overflow: 'hidden',
    borderRadius: radiusVars['--radius-full'],
    pointerEvents: 'none',
  },
  fillClipHorizontal: {
    insetInlineStart: 0,
    insetInlineEnd: 0,
    height: TRACK_SIZE,
    top: '50%',
    transform: 'translateY(-50%)',
  },
  fillClipVertical: {
    top: 0,
    bottom: 0,
    width: TRACK_SIZE,
  },
  fillMover: {
    position: 'absolute',
    inset: 0,
    overflow: 'hidden',
  },
  // A range's start is round, like the track's ends (the clip already
  // rounds a single slider's start). It shows through a disabled thumb's
  // translucent fill.
  fillMoverRangeStartHorizontal: {
    borderStartStartRadius: radiusVars['--radius-full'],
    borderEndStartRadius: radiusVars['--radius-full'],
  },
  fillMoverRangeStartVertical: {
    borderEndStartRadius: radiusVars['--radius-full'],
    borderEndEndRadius: radiusVars['--radius-full'],
  },
  fillMoverRangeHorizontal: {
    translate: {
      default: `calc(${THUMB_INSET_PX}px + var(${FILL_START}) * (100cqi - ${THUMB_SIZE}px)) 0`,
      ':dir(rtl)': `calc(-${THUMB_INSET_PX}px - var(${FILL_START}) * (100cqi - ${THUMB_SIZE}px)) 0`,
    },
  },
  fillMoverRangeVertical: {
    translate: `0 calc(-${THUMB_INSET_PX}px - var(${FILL_START}) * (100cqb - ${THUMB_SIZE}px))`,
  },
  filledTrack: {
    position: 'absolute',
    inset: 0,
    backgroundColor: {
      default: colorVars['--color-accent'],
      '@media (forced-colors: active)': 'Highlight',
    },
  },
  // The fill's end is round too, under the thumb.
  filledTrackHorizontal: {
    borderStartEndRadius: radiusVars['--radius-full'],
    borderEndEndRadius: radiusVars['--radius-full'],
  },
  filledTrackVertical: {
    borderStartStartRadius: radiusVars['--radius-full'],
    borderStartEndRadius: radiusVars['--radius-full'],
  },
  // A single slider's fill runs from the track's start to the thumb's center.
  filledTrackSingleHorizontal: {
    translate: {
      default: `calc(${THUMB_INSET_PX}px + var(${FILL_END}) * (100cqi - ${THUMB_SIZE}px) - 100cqi) 0`,
      ':dir(rtl)': `calc(100cqi - ${THUMB_INSET_PX}px - var(${FILL_END}) * (100cqi - ${THUMB_SIZE}px)) 0`,
    },
  },
  filledTrackSingleVertical: {
    translate: `0 calc(100cqb - ${THUMB_INSET_PX}px - var(${FILL_END}) * (100cqb - ${THUMB_SIZE}px))`,
  },
  // A range's fill runs from the lower thumb's center to the upper's. The
  // mover already sits at the lower one.
  filledTrackRangeHorizontal: {
    translate: {
      default: `calc((var(${FILL_END}) - var(${FILL_START})) * (100cqi - ${THUMB_SIZE}px) - 100cqi) 0`,
      ':dir(rtl)': `calc(100cqi - (var(${FILL_END}) - var(${FILL_START})) * (100cqi - ${THUMB_SIZE}px)) 0`,
    },
  },
  filledTrackRangeVertical: {
    translate: `0 calc(100cqb - (var(${FILL_END}) - var(${FILL_START})) * (100cqb - ${THUMB_SIZE}px))`,
  },
  thumb: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: radiusVars['--radius-full'],
    backgroundColor: colorVars['--color-accent'],
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: {
      default: durationVars['--duration-fast'],
      '@media (prefers-reduced-motion: reduce)': '0s',
    },
    transitionTimingFunction: easeVars['--ease-standard'],
    outline: 'none',
    // The thumb's edge in forced colors, as on the track. The focus ring
    // replaces it.
    outlineWidth: {default: null, '@media (forced-colors: active)': '1px'},
    outlineStyle: {default: null, '@media (forced-colors: active)': 'solid'},
    outlineColor: {
      default: null,
      '@media (forced-colors: active)': 'CanvasText',
    },
    outlineOffset: {default: null, '@media (forced-colors: active)': '-1px'},
    cursor: {
      default: 'grab',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
    zIndex: 1,
  },
  thumbHorizontal: {
    // Centered by its offset, not by a transform: the touch lift scales the
    // thumb (`scale`), and CSS applies `transform` inside `scale`. So a
    // centering translate would grow with it and lift the thumb off the
    // track. UISlider's lens grows around its center.
    top: `calc(50% - ${THUMB_SIZE / 2}px)`,
    insetInlineStart: 0,
    // The thumb starts at the track's inline start (the right edge under
    // RTL). It travels by its progress along the track minus its own size,
    // so its center lands where `insetPosition` places the fill and the
    // marks. `translate` is physical, so it flips its sign under RTL.
    translate: {
      default: `calc(var(${THUMB_PROGRESS}) * (100cqi - ${THUMB_SIZE}px)) 0`,
      ':dir(rtl)': `calc(var(${THUMB_PROGRESS}) * (${THUMB_SIZE}px - 100cqi)) 0`,
    },
  },
  // A thumb's touch target under a finger (UISlider's hit area): the thumb's
  // own `::before`, invisible and centered on it, larger than it. So a touch
  // presentation renders no more elements than a mouse one. Each side grows
  // by the inset `thumbHitInsets` sets on the thumb.
  thumbHit: {
    '::before': {
      content: '""',
      position: 'absolute',
      top: `var(${HIT_INSET.top})`,
      bottom: `var(${HIT_INSET.bottom})`,
      insetInlineStart: `var(${HIT_INSET.inlineStart})`,
      insetInlineEnd: `var(${HIT_INSET.inlineEnd})`,
    },
  },
  thumbVertical: {
    bottom: 0,
    // Centered by its offset (see thumbHorizontal): the same in both
    // directions, since the thumb is symmetric.
    insetInlineStart: `calc(50% - ${THUMB_SIZE / 2}px)`,
    translate: `0 calc(var(${THUMB_PROGRESS}) * (${THUMB_SIZE}px - 100cqb))`,
  },
  thumbHover: {
    backgroundColor: {
      default: colorVars['--color-accent'],
      '@media (forced-colors: active)': 'Highlight',
      // The tint is no system color, so forced colors would empty the thumb.
      ':hover:where(:not(:disabled,[aria-disabled="true"]))': {
        '@media (hover: hover) and (forced-colors: none)': `color-mix(in srgb, ${colorVars['--color-accent']}, ${colorVars['--color-tint-hover']} 15%)`,
      },
    },
  },
  // Pressed: the system's pressed overlay over the thumb's fill for as long
  // as the thumb is being dragged. A slider is a drag, not a tap — the finger
  // lands anywhere on the track and the thumb follows it — so the pressed
  // paint follows the drag state the pointer handlers already keep, on a
  // mouse and on a finger alike, rather than `:active` on the thumb itself
  // (which a press on the track never activates).
  thumbPressed: {
    backgroundImage: `linear-gradient(${colorVars['--color-overlay-pressed']}, ${colorVars['--color-overlay-pressed']})`,
  },
  thumbDisabled: {
    backgroundColor: colorVars['--color-background-muted'],
    outlineColor: {
      default: null,
      '@media (forced-colors: active)': 'GrayText',
    },
    cursor: 'default',
  },
  textValue: {
    display: 'inline-block',
    textAlign: 'end',
    fontFamily: typographyVars['--font-family-body'],
    fontSize: typeScaleVars['--text-label-size'],
    lineHeight: typeScaleVars['--text-label-leading'],
    color: colorVars['--color-text-primary'],
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  // A floor wider than any text a step shows, so the box keeps one width.
  textValueReserve: (minInlineSize: string) => ({minInlineSize}),
  marksContainer: {
    position: 'absolute',
  },
  marksContainerHorizontal: {
    insetInlineStart: 0,
    insetInlineEnd: 0,
    top: '50%',
  },
  marksContainerVertical: {
    top: 0,
    bottom: 0,
    insetInlineStart: '50%',
  },
  mark: {
    position: 'absolute',
    backgroundColor: {
      default: colorVars['--color-track'],
      '@media (forced-colors: active)': 'CanvasText',
    },
    borderRadius: radiusVars['--radius-full'],
  },
  // Marks over the filled region (at or behind the thumb in single mode,
  // between the thumbs in range mode) take the fill color so they read as
  // part of the filled track rather than the unfilled rail.
  markFilled: {
    backgroundColor: {
      default: colorVars['--color-accent'],
      '@media (forced-colors: active)': 'Highlight',
    },
  },
  markHorizontal: {
    width: 2,
    height: 8,
    transform: {
      default: 'translate(-50%, -50%)',
      ':is([dir="rtl"] *)': 'translate(50%, -50%)',
    },
  },
  markVertical: {
    height: 2,
    width: 8,
    transform: 'translate(-50%, 50%)',
  },
  markLabel: {
    position: 'absolute',
    fontFamily: typographyVars['--font-family-body'],
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
    color: colorVars['--color-text-secondary'],
    whiteSpace: 'nowrap',
  },
  markLabelHorizontal: {
    transform: {
      default: 'translateX(-50%)',
      ':is([dir="rtl"] *)': 'translateX(50%)',
    },
    top: MARK_LABEL_OFFSET,
  },
  markLabelVertical: {
    transform: 'translateY(50%)',
    insetInlineStart: THUMB_SIZE / 2 + 4,
  },
  // A horizontal mark label hangs below the middle of the control, whose
  // size never depends on its content. The row keeps room for the part of
  // the label's line below the control, so the content after the slider
  // starts below the labels.
  sliderRowMarkLabels: {
    paddingBlockEnd: {
      default: `calc(${MARK_LABEL_OFFSET - THUMB_SIZE / 2}px + ${typeScaleVars['--text-supporting-size']} * ${typeScaleVars['--text-supporting-leading']})`,
      '@media (pointer: coarse)': `calc(${MARK_LABEL_OFFSET - TOUCH_TRACK_MIN_BLOCK / 2}px + ${typeScaleVars['--text-supporting-size']} * ${typeScaleVars['--text-supporting-leading']})`,
    },
  },
});

// =============================================================================
// Helpers
// =============================================================================

function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}

/**
 * Number of decimal places a value carries, including values in exponent
 * notation (e.g. 1e-7 → 7). Used to round away binary floating-point error
 * after step arithmetic.
 */
function getDecimalPrecision(num: number): number {
  if (Math.abs(num) < 1) {
    const parts = num.toExponential().split('e-');
    if (parts.length === 2) {
      const mantissaDecimals = parts[0].split('.')[1]?.length ?? 0;
      return mantissaDecimals + parseInt(parts[1], 10);
    }
  }
  const decimalPart = String(num).split('.')[1];
  return decimalPart ? decimalPart.length : 0;
}

function snapToStep(val: number, min: number, step: number): number {
  if (step <= 0) {
    return val;
  }
  const steps = Math.round((val - min) / step);
  const snapped = min + steps * step;
  // `min + steps * step` accumulates binary floating-point error with
  // fractional steps (0 + 3 * 0.1 → 0.30000000000000004), which leaks into
  // onChange/onChangeEnd payloads, aria-valuenow, and the value tooltip.
  // Snapped values can never carry more decimals than min/step combined, so
  // rounding to that precision removes only the error.
  const precision = Math.min(
    Math.max(getDecimalPrecision(min), getDecimalPrecision(step)),
    20, // toFixed() throws past 20 digits
  );
  return Number(snapped.toFixed(precision));
}

/**
 * Moves `value` by `count` steps, rounding away binary floating-point error as
 * `snapToStep` does: `0.7 - 2 * 0.1` is `0.49999999999999994` before rounding.
 * The result keeps the decimals of `value` and of the offset, so an off-grid
 * value is not rounded onto the grid.
 */
function offsetBySteps(value: number, count: number, step: number): number {
  const offset = value + count * step;
  const precision = Math.max(
    getDecimalPrecision(value),
    getDecimalPrecision(step) + getDecimalPrecision(count),
  );
  // Past 20 decimals, rounding could cut real digits, so the sum is kept.
  if (precision > 20) {
    return offset;
  }
  // `+ 0` turns the `-0` that `toFixed` can produce into `0`.
  return Number(offset.toFixed(precision)) + 0;
}

/**
 * The farthest a range thumb may travel toward its sibling: the sibling's value
 * moved toward this thumb by the `minStepsBetweenThumbs` gap.
 */
function siblingLimit(
  values: ReadonlyArray<number>,
  thumbIndex: number,
  minSteps: number,
  step: number,
): number {
  return thumbIndex === 0
    ? offsetBySteps(values[1], -minSteps, step)
    : offsetBySteps(values[0], minSteps, step);
}

function getPercent(val: number, min: number, max: number): number {
  if (max === min) {
    return 0;
  }
  return ((val - min) / (max - min)) * 100;
}

/**
 * Thumb travel is inset by half a thumb at each end — the geometry a native
 * `input[type=range]` uses — so the thumb stays inside the component box at min
 * and max instead of overhanging it by half its width. The fill and the marks
 * map through the same inset, and `travelFraction` inverts it, so the thumb
 * tracks the pointer that grabbed it. Both directions read THUMB_SIZE, so a
 * theme cannot resize the thumb through CSS alone.
 */
const THUMB_INSET = THUMB_SIZE / 2;

function insetPosition(percent: number): string {
  return cssLength(percent, THUMB_INSET - (percent / 100) * THUMB_SIZE);
}

/** Inverse of `insetPosition`: an offset from the box start back to 0–1. */
function travelFraction(offset: number, size: number): number {
  const travel = size - THUMB_SIZE;
  if (travel > 0) {
    return (offset - THUMB_INSET) / travel;
  }
  // Narrower than the thumb, so there is no travel to map onto: fall back to
  // the raw fraction rather than dividing by zero.
  return size > 0 ? offset / size : 0;
}

function cssLength(percent: number, px: number): string {
  // Percentages of the box and step arithmetic both carry binary
  // floating-point error into the DOM (`calc(33% + 3.3999999999999995px)`).
  const round = (n: number) => Number(n.toFixed(3));
  return `calc(${round(percent)}% ${px < 0 ? '-' : '+'} ${Math.abs(round(px))}px)`;
}

/**
 * A thumb's value tooltip: hover and focus on the thumb, position from a
 * thumb-sized anchor that layout places at the value (styles.valueAnchor).
 */
function SliderValueTooltip({
  content,
  placement,
  isOpen,
  isHorizontal,
  progress,
  index,
  anchors,
  thumbRef,
  children,
}: {
  content: ReactNode;
  placement: 'above' | 'start';
  isOpen: boolean | undefined;
  isHorizontal: boolean;
  /** The thumb's place along the travel, from 0 to 1. */
  progress: number;
  index: number;
  anchors: RefObject<Map<number, ValueAnchor>>;
  thumbRef: Ref<HTMLDivElement> | undefined;
  children: (trigger: {
    ref: Ref<HTMLDivElement>;
    describedBy: string;
  }) => ReactElement;
}): ReactElement {
  const tooltip = useTooltip({
    placement,
    delay: 0,
    focusTrigger: 'always',
    isOpen,
  });
  const triggerRef = useMergedRefs<HTMLDivElement>(
    thumbRef,
    tooltip.interactionRef,
  );
  const {describedBy} = tooltip;
  const recordAnchor = useCallback(
    (element: HTMLSpanElement | null) => {
      if (element == null) {
        anchors.current.delete(index);
      } else {
        anchors.current.set(index, {
          element,
          tooltipId: tooltipIdOf(describedBy),
        });
      }
    },
    [anchors, index, describedBy],
  );
  const anchorRef = useMergedRefs<HTMLSpanElement>(
    tooltip.positionRef,
    recordAnchor,
  );
  const anchorStyle: AnchorStyle = {[THUMB_PROGRESS]: progress};
  return (
    <>
      <span
        aria-hidden="true"
        ref={anchorRef}
        {...mergeProps(
          stylex.props(
            styles.valueAnchor,
            isHorizontal
              ? styles.valueAnchorHorizontal
              : styles.valueAnchorVertical,
          ),
          {style: anchorStyle},
        )}
      />
      {children({ref: triggerRef, describedBy: tooltip.describedBy})}
      {tooltip.renderTooltip(content)}
    </>
  );
}

// =============================================================================
// Component
// =============================================================================

/**
 * A slider component for selecting numeric values or ranges.
 *
 * @example
 * ```
 * <Slider label="Volume" value={50} onChange={setValue} />
 * <Slider label="Price range" value={[20, 80]} onChange={setRange} />
 * ```
 */
export function Slider({ref, ...props}: SliderProps) {
  const {
    label,
    isLabelHidden = false,
    description,
    isDisabled = false,
    disabledMessage,
    isOptional = false,
    isRequired = false,
    status,
    labelTooltip,
    min = 0,
    max = 100,
    step = 1,
    orientation = 'horizontal',
    formatValue,
    htmlName,
    valueDisplay = 'tooltip',
    marks,
    width,
    containerXstyle,
    containerClassName,
    containerStyle,
    controlXstyle,
    controlClassName,
    controlStyle,
    value,
    onChange,
    onChangeEnd,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onKeyDown,
    onFocus,
    onBlur,
    id: idProp,
    'aria-labelledby': ariaLabelledByProp,
    'aria-describedby': ariaDescribedByProp,
    ...restWithRange
  } = props;
  const t = useComponentTranslator();
  const {minStepsBetweenThumbs: _minSteps, ...restProps} =
    restWithRange as typeof restWithRange & {minStepsBetweenThumbs?: number};
  const {rest, container} = useFieldInputStyling('Slider', restProps, {
    containerXstyle,
    containerClassName,
    containerStyle,
  });

  const isRange = Array.isArray(value);
  const minStepsBetweenThumbs =
    isRange && 'minStepsBetweenThumbs' in props
      ? ((props as SliderRangeProps).minStepsBetweenThumbs ?? 0)
      : 0;

  const isHorizontal = orientation === 'horizontal';

  // Consumer handlers run after the component's own, so the component's
  // preventDefault() calls never silence an enabled slider's consumer.
  const after =
    <E,>(own: (event: E) => void, consumer?: (event: E) => void) =>
    (event: E) => {
      own(event);
      consumer?.(event);
    };

  // A disabled slider keeps its tab stop, so the browser still sends its events.
  // Drop the caller's handlers, but keep focus and blur.
  const callerProps = withholdCallerHandlers(rest, isDisabled);
  const callerHandler = <E,>(handler?: (event: E) => void) =>
    isDisabled ? undefined : handler;
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const labelID = useId();
  const descriptionID = useId();
  const statusMessageID = useId();
  const requiredID = useId();

  const trackRef = useRef<HTMLDivElement>(null);
  const fillMoverRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const valueAnchorsRef = useRef(new Map<number, ValueAnchor>());
  /** The places an interaction holds value-tooltip anchors at, by thumb. */
  const [heldAnchors, setHeldAnchors] = useState<ReadonlyMap<number, number>>(
    () => new Map(),
  );
  const draggingThumbRef = useRef<number | null>(null);
  const [draggingThumb, setDraggingThumb] = useState<number | null>(null);

  // The thumbs track as UISlider's for every pointer (useSliderTouch): a
  // drag on a thumb is a pan. Their touch targets show only under a coarse
  // primary pointer, after hydration: one touch model on every touch
  // device. A mouse press on the track keeps the pointer
  // handlers below.
  const isTouchPresentation = useTouchPresentation().isTouch;
  const hasTouchTargets = isTouchPresentation && !isDisabled;

  // A thumb is a div[role="slider"], and `handlePointerDown` focuses it from
  // script after preventDefault — which Chromium treats as focus-visible, so
  // dragging with a mouse drew the keyboard ring (measured: `:focus-visible`
  // true on pointerdown). Gate the ring on how the user last interacted; the
  // CSS condition stays `:focus-visible`, this only narrows it.
  const [keyboardFocusThumb, setKeyboardFocusThumb] = useState<number | null>(
    null,
  );

  const {ref: modalityRef, readModality} = useInteractionModalityTracking();

  const handleThumbFocus = useCallback(
    (thumbIndex: number, _e: FocusEvent<HTMLDivElement>) => {
      // A focused disabled thumb still shows the ring.
      setKeyboardFocusThumb(readModality() === 'keyboard' ? thumbIndex : null);
    },
    [readModality],
  );

  const handleThumbBlur = useCallback((_e: FocusEvent<HTMLDivElement>) => {
    setKeyboardFocusThumb(null);
  }, []);

  // Disabled-reason tooltip. This is a *separate* useTooltip instance from the
  // per-thumb value bubble (SliderValueTooltip below): it anchors to the
  // track container and fires on hover/focus of the whole control. Disabled
  // controls swallow pointer events, so the thumb stays perceivable via
  // aria-disabled while pointer/keyboard handlers early-return on isDisabled.
  const showsDisabledMessage = isDisabled && !!disabledMessage;
  const disabledMessageTooltip = useTooltip({
    placement: 'above',
    // The track container is not naturally focusable; focusin bubbles up from
    // the thumb, so always attach focus listeners.
    focusTrigger: 'always',
    isEnabled: showsDisabledMessage,
  });

  // Required state. `aria-required` is not a supported property of
  // role="slider" in WAI-ARIA 1.2, so the thumb instead points its
  // aria-describedby at a visually hidden "Required" span — mirroring the
  // Field label's visible indicator (where isOptional takes precedence).
  // A surrounding FormLayout's defaultOptionality="required" makes an unmarked
  // field required too (FormLayout FR5).
  const conveysRequired = useResolvedRequired({isRequired, isOptional});

  // Build aria-describedby
  const describedByParts: string[] = [];
  if (description) {
    describedByParts.push(descriptionID);
  }
  if (status?.message) {
    describedByParts.push(statusMessageID);
  }
  if (conveysRequired) {
    describedByParts.push(requiredID);
  }
  if (showsDisabledMessage && disabledMessageTooltip.describedBy) {
    describedByParts.push(disabledMessageTooltip.describedBy);
  }
  const ariaDescribedBy =
    describedByParts.length > 0 ? describedByParts.join(' ') : undefined;

  // Value helpers — guard against undefined value (e.g. playground previews
  // that render the component without providing a value prop).
  const values: number[] = useMemo(() => {
    const currentValues = Array.isArray(value)
      ? value
      : [value != null ? value : min];
    return currentValues.map(currentValue => clamp(currentValue, min, max));
  }, [value, min, max]);

  const valuesRef = useCommittedRef(values);

  const getValueFromPosition = useCallback(
    (clientX: number, clientY: number): number => {
      const track = trackRef.current;
      if (!track) {
        return min;
      }
      const rect = track.getBoundingClientRect();

      // Inverse of `insetPosition`: the pointer maps onto the thumb's travel
      // (the box minus half a thumb at each end), so pressing on the thumb
      // leaves it where it is instead of jumping.
      let percent: number;
      if (isHorizontal) {
        // In RTL the inline-start (value = min) is the right edge, so measure
        // the pointer fraction from the right instead of the left. Detected
        // from the track's computed direction (lazy, only on pointer move).
        percent = travelFraction(
          isRtlElement(track) ? rect.right - clientX : clientX - rect.left,
          rect.width,
        );
      } else {
        // Vertical: bottom = min, top = max
        percent = 1 - travelFraction(clientY - rect.top, rect.height);
      }
      percent = clamp(percent, 0, 1);
      if (percent === 1) {
        return max;
      }
      const raw = min + percent * (max - min);
      return clamp(snapToStep(raw, min, step), min, max);
    },
    [min, max, step, isHorizontal],
  );

  const getClosestThumb = useCallback(
    (newValue: number): number => {
      if (!isRange) {
        return 0;
      }
      const [v0, v1] = values;
      const d0 = Math.abs(newValue - v0);
      const d1 = Math.abs(newValue - v1);
      // Prefer the lower thumb if equidistant
      return d0 <= d1 ? 0 : 1;
    },
    [isRange, values],
  );

  // The pointer's value at a press on two coincident thumbs, while no
  // movement has said which way the drag goes; the first value off it picks
  // the thumb that can travel that way (see handlePointerMove).
  const coincidentDragRef = useRef<number | null>(null);
  // Whether the drag in progress began on two coincident thumbs: such a drag
  // can always follow the pointer, so when the dragged thumb is held against
  // the other one and the pointer passes it, the other thumb takes the drag.
  const coincidentOriginRef = useRef(false);

  const updateValue = useCallback(
    (
      thumbIndex: number,
      newVal: number,
      snap = true,
      // The other thumb's values to start from, when one event moves both
      // (a drag handed from one coincident thumb to the other).
      from: ReadonlyArray<number> = values,
    ) => {
      if (isDisabled) {
        return undefined;
      }
      // Home, End, and a pointer that selects `max` skip snapping.
      // The step grid starts at `min`, so `max` can fall between steps.
      // With a minimum of 0 and a step of 3, snapping rounds 100 down to 99.
      const clamped = clamp(
        snap ? snapToStep(newVal, min, step) : newVal,
        min,
        max,
      );

      if (isRange) {
        const currentValues = [...from] as [number, number];
        currentValues[thumbIndex] = clamped;

        // Enforce minStepsBetweenThumbs
        if (thumbIndex === 0) {
          currentValues[0] = Math.min(
            currentValues[0],
            siblingLimit(currentValues, 0, minStepsBetweenThumbs, step),
          );
        } else {
          currentValues[1] = Math.max(
            currentValues[1],
            siblingLimit(currentValues, 1, minStepsBetweenThumbs, step),
          );
        }

        // Keep within bounds
        currentValues[0] = clamp(currentValues[0], min, max);
        currentValues[1] = clamp(currentValues[1], min, max);

        (onChange as SliderRangeProps['onChange'])?.(currentValues);
        return currentValues;
      }
      (onChange as SliderSingleProps['onChange'])?.(clamped);
      return [clamped];
    },
    [
      isDisabled,
      isRange,
      values,
      min,
      max,
      step,
      minStepsBetweenThumbs,
      onChange,
    ],
  );

  const onChangeEndRef = useCommittedRef(onChangeEnd);

  const fireChangeEnd = useCallback(
    (newValues?: ReadonlyArray<number>) => {
      const currentValues = newValues ?? valuesRef.current;
      const cb = onChangeEndRef.current;
      // The committed values decide the shape: an owner can answer onChange by
      // switching between a single and a range slider.
      if (currentValues.length > 1) {
        (cb as SliderRangeProps['onChangeEnd'])?.(
          currentValues as unknown as [number, number],
        );
      } else {
        (cb as SliderSingleProps['onChangeEnd'])?.(currentValues[0]);
      }
    },
    [onChangeEndRef, valuesRef],
  );

  // Pointer handlers
  // The pointer that owns the drag in progress. A control tracks one touch
  // (UIKit's `isMultipleTouchEnabled` is false by default): another finger
  // landing on the slider, moving or lifting never takes over or ends the
  // drag the first one owns.
  const dragPointerRef = useRef<number | null>(null);

  // Removes the document lostpointercapture listener of the drag in progress.
  // It exists only while a drag does, so an idle slider holds no document
  // listener.
  const detachLostCaptureRef = useRef<(() => void) | null>(null);

  const endDrag = useCallback(
    (pointerId: number) => {
      if (
        draggingThumbRef.current !== null &&
        pointerId === dragPointerRef.current
      ) {
        detachLostCaptureRef.current?.();
        detachLostCaptureRef.current = null;
        draggingThumbRef.current = null;
        dragPointerRef.current = null;
        coincidentDragRef.current = null;
        coincidentOriginRef.current = false;
        setDraggingThumb(null);
        fireChangeEnd();
      }
    },
    [fireChangeEnd],
  );

  // A slider unmounted mid-drag leaves no listener behind.
  useEffect(() => () => detachLostCaptureRef.current?.(), []);

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (isDisabled) {
        return;
      }
      // Only a primary button presses: a right click or a macOS ctrl-click
      // is the platform's context request, and a pen's
      // barrel button presses nothing either.
      if (!isPrimaryClick(e)) {
        return;
      }
      // A press on a thumb belongs to the slider's gestures (useSliderTouch),
      // which pan it for every pointer. The thumb still takes focus from any
      // press, as it did. A finger's or a pen's tap on the track sets the
      // value when it lifts. So only a mouse press on the track goes on.
      const thumb = (e.target as Element).closest<HTMLElement>(
        '[role="slider"]',
      );
      if (thumb != null) {
        thumb.focus();
        setKeyboardFocusThumb(null);
        return;
      }
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        return;
      }
      e.preventDefault();
      if (draggingThumbRef.current !== null) {
        return;
      }
      dragPointerRef.current = e.pointerId;

      // If the click originated from a mark element, snap to that mark's value
      // instead of calculating from pointer position (avoids off-by-one when
      // clicking on wide labels like "100").
      const markEl = (e.target as HTMLElement).closest<HTMLElement>(
        '[data-mark-value]',
      );
      const newVal = markEl
        ? Number(markEl.dataset.markValue)
        : getValueFromPosition(e.clientX, e.clientY);
      const track = trackRef.current;
      const thumbs = track?.querySelectorAll<HTMLElement>('[role="slider"]');
      const pressedThumb = (e.target as Element).closest<HTMLElement>(
        '[role="slider"]',
      );
      const pressedThumbIndex =
        pressedThumb == null || thumbs == null
          ? -1
          : Array.from(thumbs).indexOf(pressedThumb);
      // A direct thumb press owns that thumb; track and mark presses choose
      // the nearest value. Two thumbs on one value are the exception: only
      // one of them can travel toward where the pointer goes. A track press
      // beside them picks the thumb on its side. A press on the thumbs
      // themselves (or on their shared value) moves nothing: the pressed
      // thumb holds the press until the pointer moves, and the direction of
      // that first movement from the press picks the thumb.
      const isCoincident = isRange && values[0] === values[1];
      let thumbIndex =
        pressedThumbIndex >= 0 ? pressedThumbIndex : getClosestThumb(newVal);
      const parks =
        isCoincident && (pressedThumbIndex >= 0 || newVal === values[0]);
      // Until the first movement, a parked press is held by the upper thumb,
      // the one drawn over the lower one, wherever it landed: on the thumbs
      // (which the upper thumb covers) or on their shared value elsewhere,
      // such as its mark label. So its pressed paint shows, and a press that
      // never moves leaves focus on the same thumb.
      if (parks && pressedThumbIndex < 0) {
        thumbIndex = 1;
      }
      // The first movement is measured from the pointer itself, not from a
      // mark it pressed (a wide label sits away from its mark's value).
      coincidentDragRef.current = parks
        ? getValueFromPosition(e.clientX, e.clientY)
        : null;
      // Only a drag that began on the shared thumbs, the press that waited for
      // the first movement, hands itself to the other thumb (FR6); a track
      // press beside them already picked its thumb.
      coincidentOriginRef.current = parks;
      if (isCoincident && !parks) {
        thumbIndex = newVal > values[0] ? 1 : 0;
      }
      draggingThumbRef.current = thumbIndex;
      setDraggingThumb(thumbIndex);
      const nextValue = parks ? values[thumbIndex] : newVal;
      updateValue(thumbIndex, nextValue, nextValue !== max);

      // Focus the thumb that owns this drag.
      thumbs?.[thumbIndex]?.focus();
      // Also clear it explicitly: focusing an already-focused thumb fires no
      // focus event, so a thumb the user had tabbed to would keep its ring
      // through the drag.
      setKeyboardFocusThumb(null);

      // A capture lost without an up or a cancel (the browser releases it, or
      // script does) still ends the drag, so the slider never stays held by a
      // pointer that is gone. The listener sits on the document, where
      // lostpointercapture bubbles to and where the browser fires it when the
      // captured node is removed, so a control node replaced during the drag
      // (a FormLayout direction change) is still covered. It lives only for
      // this drag.
      const doc = (e.currentTarget as HTMLElement).ownerDocument;
      const onLostCapture = (event: globalThis.PointerEvent) =>
        endDrag(event.pointerId);
      doc.addEventListener('lostpointercapture', onLostCapture);
      detachLostCaptureRef.current = () =>
        doc.removeEventListener('lostpointercapture', onLostCapture);

      if (
        typeof (e.currentTarget as HTMLElement).setPointerCapture === 'function'
      ) {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }
    },
    [
      isDisabled,
      isRange,
      values,
      getValueFromPosition,
      getClosestThumb,
      updateValue,
      endDrag,
      max,
    ],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (
        draggingThumbRef.current === null ||
        e.pointerId !== dragPointerRef.current ||
        isDisabled
      ) {
        return;
      }
      const newVal = getValueFromPosition(e.clientX, e.clientY);
      // Hands the drag to a thumb, with its focus and pressed paint.
      const handTo = (thumbIndex: number) => {
        if (thumbIndex === draggingThumbRef.current) {
          return;
        }
        draggingThumbRef.current = thumbIndex;
        setDraggingThumb(thumbIndex);
        const thumbs =
          trackRef.current?.querySelectorAll<HTMLElement>('[role="slider"]');
        thumbs?.[thumbIndex]?.focus();
        setKeyboardFocusThumb(null);
      };
      const pressValue = coincidentDragRef.current;
      if (pressValue !== null) {
        if (newVal === pressValue) {
          return;
        }
        // The first movement from a press on coincident thumbs hands the
        // drag to the thumb that can travel that way.
        coincidentDragRef.current = null;
        handTo(newVal > pressValue ? 1 : 0);
      } else if (coincidentOriginRef.current) {
        // A drag that began on coincident thumbs follows the pointer either
        // way: once the pointer passes the other thumb, the dragged one stops
        // against it and the other takes the drag (a first step that drifted
        // the wrong way never sticks the drag).
        const current = valuesRef.current;
        const dragging = draggingThumbRef.current;
        const other = dragging === 0 ? 1 : 0;
        if (
          (dragging === 0 && newVal > current[1]) ||
          (dragging === 1 && newVal < current[0])
        ) {
          // The dragged thumb ends against the other one, as if it had
          // followed the pointer there, and the other follows the pointer on.
          const from = [...current];
          from[dragging] = current[other];
          handTo(other);
          updateValue(other, newVal, newVal !== max, from);
          return;
        }
      }
      updateValue(draggingThumbRef.current, newVal, newVal !== max);
    },
    [isDisabled, getValueFromPosition, updateValue, valuesRef, max],
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLDivElement>) => endDrag(e.pointerId),
    [endDrag],
  );

  // The touch presentation's value model (useSliderTouch reads it fresh).
  const updateValueRef = useCommittedRef(updateValue);
  const touchModel: SliderTouchModel = {
    min,
    max,
    isRange,
    isHorizontal,
    isDisabled: isDisabled ?? false,
    thumbSize: THUMB_SIZE,
    values: () => valuesRef.current,
    // The value updateValue would report for this thumb.
    constrain: (index, raw) => {
      const next =
        raw >= max ? max : clamp(snapToStep(raw, min, step), min, max);
      if (!isRange) {
        return next;
      }
      const limit = siblingLimit(
        valuesRef.current,
        index,
        minStepsBetweenThumbs,
        step,
      );
      return index === 0
        ? clamp(Math.min(next, limit), min, max)
        : clamp(Math.max(next, limit), min, max);
    },
    bounds: index => {
      if (!isRange) {
        return [min, max];
      }
      const limit = clamp(
        siblingLimit(valuesRef.current, index, minStepsBetweenThumbs, step),
        min,
        max,
      );
      return index === 0 ? [min, limit] : [limit, max];
    },
    change: (index, next, from) =>
      updateValueRef.current(index, next, next !== max, from),
    // A finger paints the thumb pressed and opens its value tooltip.
    // `handlePointerDown` already focused it.
    press: index => {
      setDraggingThumb(index);
      // When a thumb of this slider holds focus, a drag handed to the other
      // thumb takes the focus along. Every press on a thumb focuses it.
      const thumbs =
        trackRef.current?.querySelectorAll<HTMLElement>('[role="slider"]');
      const active = trackRef.current?.ownerDocument.activeElement;
      if (index != null && thumbs != null && active != null) {
        const list = Array.from(thumbs);
        if (list.includes(active as HTMLElement) && list[index] !== active) {
          list[index]?.focus();
        }
      }
    },
    // The touch interaction ended, in the handler that ended it: the lift, a
    // cancel or the coast's last frame. The owner renders the last value
    // now, from that same handler. Then the controller can hand the parts
    // back to the stylesheet, and onChangeEnd carries the rendered value.
    commit: (index, next) => {
      // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the owner must render the interaction's last value before the parts return to the stylesheet and onChangeEnd reads it
      flushSync(() => {
        if (next !== null) {
          updateValueRef.current(index, next, next !== max);
        }
        setDraggingThumb(null);
      });
    },
    reportEnd: () => fireChangeEnd(),
    // A held anchor renders at its held place, so a render during the drag
    // writes nothing on it. In Chromium, any style change on an element in
    // anchor positioning lays it out.
    holdAnchor: index => {
      const anchor = valueAnchorsRef.current.get(index)?.element;
      const progress = parseFloat(
        anchor?.style.getPropertyValue(THUMB_PROGRESS) ?? '',
      );
      if (anchor == null || !Number.isFinite(progress)) {
        return null;
      }
      setHeldAnchors(held => new Map(held).set(index, progress));
      return progress;
    },
    // From the controller's hand-back, after the owner rendered the last
    // value. The anchors take their final place in this render, before the
    // next frame.
    releaseAnchors: indices => {
      // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the anchors must reach their final place in the task that ends the tooltips' translates
      flushSync(() => {
        setHeldAnchors(held => {
          const next = new Map(held);
          for (const index of indices) {
            next.delete(index);
          }
          return next;
        });
      });
    },
    // A tap on the track, from useSliderTouch. It takes a mark's value on a
    // mark, else the point along the travel. It moves the thumb a track
    // press moves.
    valueAt: (x, y) => {
      const mark = trackRef.current?.ownerDocument
        .elementFromPoint?.(x, y)
        ?.closest<HTMLElement>('[data-mark-value]');
      return mark != null
        ? Number(mark.dataset.markValue)
        : getValueFromPosition(x, y);
    },
    thumbFor: value => getClosestThumb(value),
  };
  useSliderTouch({
    isEnabled: !isDisabled,
    model: touchModel,
    thumbCount: values.length,
    thumbsWrapped: valueDisplay === 'tooltip' && !showsDisabledMessage,
    getParts: (): SliderTouchParts | null => {
      const control = trackRef.current;
      if (control == null) {
        return null;
      }
      const thumbs = Array.from(
        control.querySelectorAll<HTMLElement>('[role="slider"]'),
      );
      return {
        control,
        thumbs,
        fillMover: fillMoverRef.current,
        fill: fillRef.current,
        tooltips: thumbs.map((_, index) => {
          const anchor = valueAnchorsRef.current.get(index);
          return anchor == null
            ? null
            : control.ownerDocument.getElementById(anchor.tooltipId);
        }),
      };
    },
  });

  // Keyboard handler
  const handleKeyDown = useCallback(
    (thumbIndex: number, e: KeyboardEvent<HTMLDivElement>) => {
      if (isDisabled) {
        return;
      }
      // Only the key map acts, plain or with Shift. Other modified
      // keys belong to the browser (history navigation, scrolling
      // to the top or bottom) and to app shortcuts, so they pass through.
      if (e.altKey || e.ctrlKey || e.metaKey) {
        return;
      }
      // Unlike a text field, a thumb has no caret to show where input is
      // going, so a keypress after a mouse drag must bring the ring back.
      // Bare Shift changes shared modality to keyboard, but is not itself
      // navigation for the thumb. Check this event's modifier flags too: a
      // later chord must not restore the ring using that keyboard history.
      // Shift+Tab and Shift+Arrow still count because their key is not Shift.
      if (
        e.key !== 'Shift' &&
        !e.metaKey &&
        !e.altKey &&
        !e.ctrlKey &&
        readModality() === 'keyboard'
      ) {
        setKeyboardFocusThumb(thumbIndex);
      }
      const currentVal = values[thumbIndex];
      let newVal: number;

      // On a horizontal track the keyboard follows the track's direction:
      // under RTL the value grows toward the left, so ArrowLeft increases and
      // ArrowRight decreases (APG Slider). Up/Down and a vertical track are
      // direction-free.
      const towardMax =
        isHorizontal && isRtlElement(trackRef.current)
          ? 'ArrowLeft'
          : 'ArrowRight';
      const towardMin = towardMax === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';

      switch (e.key) {
        case towardMax:
        case 'ArrowUp':
          newVal = currentVal + step;
          break;
        case towardMin:
        case 'ArrowDown':
          newVal = currentVal - step;
          break;
        case 'PageUp':
          newVal = currentVal + step * 10;
          break;
        case 'PageDown':
          newVal = currentVal - step * 10;
          break;
        case 'Home':
          newVal = min;
          break;
        case 'End':
          newVal = max;
          break;
        default:
          return;
      }

      e.preventDefault();
      const toBound = e.key === 'Home' || e.key === 'End';
      // The owner renders the step first, so onChangeEnd carries the value
      // the owner rendered, after any clamp or snap. A rendered value that
      // has not changed may still change later (a transition, a promise),
      // so then the step reports the value it emitted.
      const track = trackRef.current;
      const before = valuesRef.current;
      let emitted: ReadonlyArray<number> | undefined;
      // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the owner must render the step before onChangeEnd reads it
      flushSync(() => {
        emitted = updateValue(thumbIndex, newVal, !toBound);
      });
      if (trackRef.current != null) {
        const after = valuesRef.current;
        const isUnchanged =
          after.length === before.length &&
          after.every((v, i) => v === before[i]);
        fireChangeEnd(isUnchanged ? emitted : undefined);
      } else if (track?.isConnected === true && emitted != null) {
        // A hidden tree (Activity, or a suspended boundary) keeps its DOM but
        // detaches its refs, so its committed values cannot be read. It
        // reports the value the slider emitted. An unmounted slider reports
        // nothing.
        fireChangeEnd(emitted);
      }
    },
    [
      isDisabled,
      isHorizontal,
      values,
      step,
      min,
      max,
      updateValue,
      fireChangeEnd,
      readModality,
      valuesRef,
    ],
  );

  // Format display value
  const displayValue = (val: number): string => {
    if (formatValue) {
      return formatValue(val);
    }
    return String(val);
  };

  // Render a thumb
  // Each thumb's touch target grows to UISlider's 48 pt around the thumb.
  // A range's two targets never reach into each other: on the side facing
  // the other thumb, the growth stops at half the gap. So a finger takes the
  // nearer thumb. Container units measure the travel, so the gap needs no
  // layout read.
  const hitGrowth = (UIKIT_SLIDER.thumbHitTarget - THUMB_SIZE) / 2;
  const thumbHitInsets = (thumbIndex: number) => {
    const full = `${-hitGrowth}px`;
    let facing = full;
    if (isRange && max > min) {
      const spread = (values[1] - values[0]) / (max - min);
      const travel = isHorizontal ? '100cqi' : '100cqb';
      facing = `calc(-1 * clamp(0px, (${spread} * (${travel} - ${THUMB_SIZE}px) - ${THUMB_SIZE}px) / 2, ${hitGrowth}px))`;
    }
    // Values grow toward the inline end, and upward on a vertical slider.
    const towardLower = isRange && thumbIndex === 1 ? facing : full;
    const towardUpper = isRange && thumbIndex === 0 ? facing : full;
    const [top, bottom, inlineStart, inlineEnd] = isHorizontal
      ? [full, full, towardLower, towardUpper]
      : [towardUpper, towardLower, full, full];
    return {
      [HIT_INSET.top]: top,
      [HIT_INSET.bottom]: bottom,
      [HIT_INSET.inlineStart]: inlineStart,
      [HIT_INSET.inlineEnd]: inlineEnd,
    };
  };

  const renderThumb = (thumbIndex: number) => {
    const val = values[thumbIndex];
    const percent = getPercent(val, min, max);

    const positionStyle: ThumbStyle = {
      [THUMB_PROGRESS]: percent / 100,
      ...(hasTouchTargets ? thumbHitInsets(thumbIndex) : null),
    };

    // In range mode each thumb keeps a short individual name that composes
    // with the group label (announced via the group's aria-labelledby), per
    // the APG multi-thumb slider pattern. In single mode the thumb takes its
    // name from the visible label element via aria-labelledby.
    const thumbLabel = isRange
      ? thumbIndex === 0
        ? t('@astryx.slider.minimumThumb')
        : t('@astryx.slider.maximumThumb')
      : undefined;

    // ARIA bounds must agree with the movement clamping in updateValue: in
    // range mode a thumb can't cross its sibling (minus the
    // minStepsBetweenThumbs gap), and the result is always clamped to
    // [min, max].
    const ariaValueMin =
      isRange && thumbIndex === 1
        ? clamp(siblingLimit(values, 1, minStepsBetweenThumbs, step), min, max)
        : min;
    const ariaValueMax =
      isRange && thumbIndex === 0
        ? clamp(siblingLimit(values, 0, minStepsBetweenThumbs, step), min, max)
        : max;

    // Suppress the per-thumb value bubble while the disabled-message tooltip is
    // showing, so a disabled slider surfaces the *reason* on hover/focus rather
    // than stacking two tooltips over the same thumb.
    const useValueTooltip = valueDisplay === 'tooltip' && !showsDisabledMessage;
    const tooltipPlacement = isHorizontal ? 'above' : 'start';

    const thumbElement = (
      trigger: {ref: Ref<HTMLDivElement>; describedBy: string} | null,
    ) => (
      <div
        key={thumbIndex}
        {...(!isRange ? callerProps : undefined)}
        ref={trigger != null ? trigger.ref : !isRange ? ref : undefined}
        id={!isRange ? id : undefined}
        role="slider"
        // A disabled thumb keeps its Tab stop.
        tabIndex={0}
        aria-valuemin={ariaValueMin}
        aria-valuemax={ariaValueMax}
        aria-valuenow={val}
        aria-valuetext={formatValue ? formatValue(val) : undefined}
        aria-orientation={orientation}
        aria-disabled={isDisabled || undefined}
        aria-invalid={status?.type === 'error' ? true : undefined}
        aria-label={thumbLabel}
        // A caller aria-labelledby names the control together with its label.
        aria-labelledby={
          !isRange ? joinAriaIDs(labelID, ariaLabelledByProp) : undefined
        }
        aria-describedby={
          [
            !isRange ? ariaDescribedByProp : undefined,
            ariaDescribedBy,
            trigger?.describedBy,
          ]
            .filter(Boolean)
            .join(' ') || undefined
        }
        onKeyDown={after(
          e => handleKeyDown(thumbIndex, e),
          !isRange ? callerHandler(onKeyDown) : undefined,
        )}
        onFocus={after(
          e => handleThumbFocus(thumbIndex, e),
          !isRange ? onFocus : undefined,
        )}
        onBlur={after(handleThumbBlur, !isRange ? onBlur : undefined)}
        {...mergeProps(
          themeProps('slider-thumb', {
            orientation,
            disabled: isDisabled ? 'disabled' : null,
          }),
          stylex.props(
            styles.thumb,
            isHorizontal ? styles.thumbHorizontal : styles.thumbVertical,
            !isDisabled && styles.thumbHover,
            !isDisabled && draggingThumb === thumbIndex && styles.thumbPressed,
            isDisabled && styles.thumbDisabled,
            keyboardFocusThumb === thumbIndex &&
              focusOutlineStyles.focusVisible,
            hasTouchTargets && styles.thumbHit,
          ),
          undefined,
          positionStyle,
        )}
      />
    );

    if (useValueTooltip) {
      return (
        <SliderValueTooltip
          key={thumbIndex}
          content={displayValue(val)}
          placement={tooltipPlacement}
          // A drag keeps its own thumb's value showing and closes the other
          // thumb's, which a drag handed over from it may have forced open.
          isOpen={
            draggingThumb === null ? undefined : draggingThumb === thumbIndex
          }
          isHorizontal={isHorizontal}
          progress={heldAnchors.get(thumbIndex) ?? percent / 100}
          index={thumbIndex}
          anchors={valueAnchorsRef}
          thumbRef={!isRange ? ref : undefined}>
          {thumbElement}
        </SliderValueTooltip>
      );
    }

    return thumbElement(null);
  };

  // The filled range's ends as progress: it ends at the thumb centers. So it
  // uses the same inset travel as the thumbs (see styles.fillClip).
  const fillStart = isRange ? getPercent(values[0], min, max) / 100 : 0;
  const fillEnd = getPercent(values[isRange ? 1 : 0], min, max) / 100;
  const fillStyle: FillStyle = {[FILL_START]: fillStart, [FILL_END]: fillEnd};

  const longestText = useMemo(() => {
    if (valueDisplay !== 'text') {
      return 0;
    }
    const format = formatValue ?? String;
    const count = step > 0 ? Math.floor((max - min) / step) : 0;
    const shown =
      count <= 200
        ? Array.from({length: count + 1}, (_, i) => min + i * step)
        : [min, min + step, max - step];
    // End shows `max` itself, which can lie off the step grid.
    return Math.max(
      format(max).length,
      ...shown.map(
        value => format(clamp(snapToStep(value, min, step), min, max)).length,
      ),
    );
  }, [valueDisplay, formatValue, min, max, step]);

  // Text value display. The box has a floor of one ch per character of the
  // longest text a value shows, plus one ch, and the text sits at its end. The
  // track then keeps one length while the value changes and while a thumb is
  // dragged, so the thumb stays under the pointer. Up to 200 steps, every
  // value is formatted to find the longest text; above that, the ends and the
  // values one step in from them. A range counts its catalog message with
  // both values at that longest length.
  let textDisplay = null;
  if (valueDisplay === 'text') {
    const longest = '0'.repeat(longestText);
    const reservedText = isRange
      ? t('@astryx.slider.rangeValue', {start: longest, end: longest})
      : longest;
    textDisplay = (
      <span
        {...stylex.props(
          styles.textValue,
          styles.textValueReserve(`${reservedText.length + 1}ch`),
        )}>
        {isRange
          ? t('@astryx.slider.rangeValue', {
              start: displayValue(values[0]),
              end: displayValue(values[1]),
            })
          : displayValue(values[0])}
      </span>
    );
  }

  return (
    <Field
      {...container}
      label={label}
      isLabelHidden={isLabelHidden}
      description={description}
      inputID={id}
      labelID={labelID}
      // The thumb is a div[role="slider"], which a <label htmlFor> can't
      // name (only form-associated elements are labelable). Render the label
      // as a group label and associate it via aria-labelledby instead: the
      // single thumb references it directly, and in range mode the
      // role="group" container references it while each thumb keeps its own
      // "Minimum value"/"Maximum value" name.
      isGroupLabel
      descriptionID={description ? descriptionID : undefined}
      isOptional={isOptional}
      isRequired={isRequired}
      isDisabled={isDisabled}
      status={
        status
          ? {
              type: status.type,
              message: status.message,
              messageID: status.message ? statusMessageID : undefined,
            }
          : undefined
      }
      labelTooltip={labelTooltip}
      statusVariant="detached"
      width={width}>
      <div
        {...mergeProps(
          themeProps('slider', {
            orientation,
            disabled: isDisabled ? 'disabled' : null,
          }),
          stylex.props(
            styles.sliderRow,
            isHorizontal &&
              marks?.some(mark => Boolean(mark.label)) === true &&
              styles.sliderRowMarkLabels,
          ),
        )}>
        {/* A disabled slider submits no value. */}
        {htmlName != null &&
          !isDisabled &&
          values.map((v, i) => (
            <input
              // Positional identity: index 0 is the start thumb, 1 the end.
              key={i === 0 ? 'start' : 'end'}
              type="hidden"
              name={htmlName}
              value={String(v)}
            />
          ))}
        <div
          // In range mode the role="group" control takes the base props; a
          // single slider gives them to its role="slider" thumb.
          {...(isRange ? callerProps : undefined)}
          {...(isRange
            ? {
                onKeyDown: callerHandler(onKeyDown),
                onFocus,
                onBlur,
                'aria-describedby': ariaDescribedByProp,
              }
            : undefined)}
          ref={useMergedRefs(
            isRange ? ref : undefined,
            trackRef,
            modalityRef,
            disabledMessageTooltip.ref,
          )}
          {...(isRange
            ? {
                role: 'group',
                'aria-labelledby': joinAriaIDs(labelID, ariaLabelledByProp),
              }
            : undefined)}
          onPointerDown={after(handlePointerDown, callerHandler(onPointerDown))}
          onPointerMove={after(handlePointerMove, callerHandler(onPointerMove))}
          onPointerUp={after(handlePointerUp, callerHandler(onPointerUp))}
          onPointerCancel={after(
            handlePointerUp,
            callerHandler(onPointerCancel),
          )}
          {...mergeProps(
            themeProps('slider-control', {
              orientation,
              disabled: isDisabled ? 'disabled' : null,
            }),
            stylex.props(
              styles.trackContainer,
              isHorizontal
                ? styles.trackContainerHorizontal
                : styles.trackContainerVertical,
              isDisabled && styles.trackContainerDisabled,
              controlXstyle,
            ),
            controlClassName,
            controlStyle,
          )}>
          {isHorizontal && (
            <div aria-hidden="true" {...stylex.props(styles.rowSizer)}>
              <input
                size={20}
                disabled
                tabIndex={-1}
                autoComplete="off"
                // An id no form has: the sizer has no form owner, so an
                // enclosing form's elements, data and validation skip it.
                form={`${id}-sizer-no-form`}
                {...stylex.props(styles.rowSizerBox)}
              />
            </div>
          )}
          <div {...stylex.props(styles.travelBox)}>
            {/* Background track */}
            <div
              aria-hidden="true"
              {...mergeProps(
                themeProps('slider-track', {orientation}),
                stylex.props(
                  styles.track,
                  isDisabled && styles.trackDisabled,
                  isHorizontal
                    ? styles.trackHorizontal
                    : [styles.trackVertical, rtlStyles.centerInline('0px')],
                ),
              )}
            />

            {/* Filled track */}
            <div
              aria-hidden="true"
              {...stylex.props(
                styles.fillClip,
                isHorizontal
                  ? styles.fillClipHorizontal
                  : [styles.fillClipVertical, rtlStyles.centerInline('0px')],
              )}>
              <div
                ref={fillMoverRef}
                {...mergeProps(
                  stylex.props(
                    styles.fillMover,
                    isRange &&
                      (isHorizontal
                        ? [
                            styles.fillMoverRangeHorizontal,
                            styles.fillMoverRangeStartHorizontal,
                          ]
                        : [
                            styles.fillMoverRangeVertical,
                            styles.fillMoverRangeStartVertical,
                          ]),
                  ),
                  {style: fillStyle},
                )}>
                <div
                  ref={fillRef}
                  {...mergeProps(
                    stylex.props(
                      styles.filledTrack,
                      isHorizontal
                        ? styles.filledTrackHorizontal
                        : styles.filledTrackVertical,
                      isRange
                        ? isHorizontal
                          ? styles.filledTrackRangeHorizontal
                          : styles.filledTrackRangeVertical
                        : isHorizontal
                          ? styles.filledTrackSingleHorizontal
                          : styles.filledTrackSingleVertical,
                    ),
                    {style: fillStyle},
                  )}
                />
              </div>
            </div>

            {/* Marks */}
            {marks && (
              <div
                aria-hidden="true"
                {...stylex.props(
                  styles.marksContainer,
                  isHorizontal
                    ? styles.marksContainerHorizontal
                    : styles.marksContainerVertical,
                )}>
                {marks.map(mark => {
                  const percent = getPercent(mark.value, min, max);
                  const markPos = isHorizontal
                    ? {insetInlineStart: insetPosition(percent)}
                    : {bottom: insetPosition(percent)};
                  // Marks at or inside the filled region take the fill color:
                  // at or behind the thumb in single mode, between the thumbs
                  // in range mode.
                  const isFilled = isRange
                    ? mark.value >= values[0] && mark.value <= values[1]
                    : mark.value <= values[0];
                  return (
                    <div key={mark.value}>
                      <div
                        data-testid="slider-mark"
                        data-mark-value={mark.value}
                        {...mergeProps(
                          stylex.props(
                            styles.mark,
                            isHorizontal
                              ? styles.markHorizontal
                              : styles.markVertical,
                            isFilled && styles.markFilled,
                          ),
                          {style: markPos},
                        )}
                      />
                      {mark.label && (
                        <span
                          data-testid="slider-mark-label"
                          data-mark-value={mark.value}
                          {...mergeProps(
                            stylex.props(
                              styles.markLabel,
                              isHorizontal
                                ? styles.markLabelHorizontal
                                : styles.markLabelVertical,
                            ),
                            {style: markPos},
                          )}>
                          {mark.label}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Thumbs */}
            {values.map((_, i) => renderThumb(i))}
          </div>
        </div>

        {textDisplay}
      </div>
      {conveysRequired && (
        <VisuallyHidden id={requiredID}>
          {t('@astryx.slider.required')}
        </VisuallyHidden>
      )}
      {showsDisabledMessage &&
        disabledMessageTooltip.renderTooltip(disabledMessage)}
    </Field>
  );
}

Slider.displayName = 'Slider';
