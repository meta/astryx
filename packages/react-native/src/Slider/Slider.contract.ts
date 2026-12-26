// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Slider/Slider.doc.mjs) with this library's additions (./Slider.additions.ts).
// Written against core 0.7.17.
// web-only, not offered here:
//   formatValue (callback returns a value; only void callbacks are portable today)
//   htmlName (HTML attribute)
//   width (CSS length)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// diverges from upstream:
//   accessibilityStep (MediaScrubber: core has no screen-reader step; on the web a range input moves by `step`, and a playback position read one second per swipe is unusable, so the caller names a coarser step for VoiceOver and TalkBack adjustments)
//   valueText (Core formats the value with formatValue, a callback that returns words, which the portable contract lists web-only; the caller passes the current value's words instead)
//   backGesture (Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component)
// library additions (core does not document them; offered on iOS and Android): accessibilityStep, valueText, backGesture
// type overrides:
//   value (core's `number | [number, number]`, which TypeScript can say; Slider.tsx types the single and the range form, as core does)
//   onChange (takes the form of `value`)
//   onChangeEnd (takes the form of `value`)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the control.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Slider core contract: shared by iOS and Android. */
export interface SliderCoreProps extends AstryxSharedBaseProps {
  /** Label text (always rendered for accessibility). */
  label: string;
  /** Current value: a `number` for single thumb mode or `[number, number]` for range mode. */
  value: number | [number, number];
  /** Callback fired on value change during drag. */
  onChange?: ((value: number) => void) | ((value: [number, number]) => void);
  /** Callback fired when an interaction ends, with the value you render. */
  onChangeEnd?: ((value: number) => void) | ((value: [number, number]) => void);
  /** Minimum value. */
  min?: number;
  /** Maximum value. */
  max?: number;
  /** Step increment. */
  step?: number;
  /** Minimum number of steps between thumbs in range mode; prevents thumbs from overlapping. */
  minStepsBetweenThumbs?: number;
  /** Orientation of the slider. */
  orientation?: 'horizontal' | 'vertical';
  /** How the current value is displayed. */
  valueDisplay?: 'tooltip' | 'text' | 'none';
  /** Tick marks at specified positions with optional labels. Unfilled marks use the track color; marks inside the filled region (at or behind the thumb, or between the thumbs in range mode) use the fill color. */
  marks?: ReadonlyArray<{value: number; label?: string}>;
  /** Whether the slider is disabled. */
  isDisabled?: boolean;
  /** Explains why the slider is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the thumb focusable via aria-disabled (value changes stay blocked). Use this instead of wrapping a disabled Slider in Tooltip. Disabled controls swallow the hover events an external Tooltip needs. */
  disabledMessage?: string;
  /** Whether the field is optional. */
  isOptional?: boolean;
  /** Whether the field is required. */
  isRequired?: boolean;
  /** Whether to visually hide the label. */
  isLabelHidden?: boolean;
  /** Description text rendered below the label. */
  description?: string;
  /** Status indicator object (`{ type, message }`) for validation feedback. */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** Tooltip text for an info icon displayed next to the label. */
  labelTooltip?: string;
  /** How far one screen-reader adjustment (VoiceOver swipe up or down, TalkBack volume keys) moves the value, when it should be coarser than `step`: a playback position moves by its skip interval, not one second. The result still snaps to `step`. Omitted: `step`. */
  accessibilityStep?: number;
  /** The words for the current value, shown by valueDisplay and read by screen readers in place of the number, such as a time for a playback position; a range takes a pair, the lower value's words first. Update it with value. Omitted: the number. */
  valueText?: string | [string, string];
  /** When the back gesture may begin on a drag that starts on the slider. Unset: a horizontal slider keeps its horizontal drags, also at the screen edge. 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture (the other way still moves the thumb); 'never' keeps both directions. The slider keeps the screen edge unset and under 'never' (a thumb at the edge stays draggable); 'always' and 'atLeadingEdge' hand it over with the back direction. A vertical slider is unaffected. */
  backGesture?: 'always' | 'atLeadingEdge' | 'never';
}

export const SLIDER_CONTRACT: ContractData = {
  name: 'Slider',
  baseTarget: 'control',
  core: {
    label: {kind: 'string', required: true},
    value: {kind: 'numberOrPair', required: true},
    onChange: {kind: 'fn', required: false},
    onChangeEnd: {kind: 'fn', required: false},
    min: {kind: 'number', required: false, default: 0},
    max: {kind: 'number', required: false, default: 100},
    step: {kind: 'number', required: false, default: 1},
    minStepsBetweenThumbs: {kind: 'number', required: false, default: 0},
    orientation: {
      kind: 'enum',
      required: false,
      values: ['horizontal', 'vertical'],
      default: 'horizontal',
    },
    valueDisplay: {
      kind: 'enum',
      required: false,
      values: ['tooltip', 'text', 'none'],
      default: 'tooltip',
    },
    marks: {kind: 'array', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    status: {kind: 'record', required: false},
    labelTooltip: {kind: 'string', required: false},
    accessibilityStep: {kind: 'number', required: false},
    valueText: {kind: 'textOrPair', required: false},
    backGesture: {
      kind: 'enum',
      required: false,
      values: ['always', 'atLeadingEdge', 'never'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'formatValue',
    'htmlName',
    'width',
    'containerXstyle',
    'containerClassName',
    'containerStyle',
    'controlXstyle',
    'controlClassName',
    'controlStyle',
  ],
  divergesFromUpstream: ['accessibilityStep', 'valueText', 'backGesture'],
  typeOverrides: ['value', 'onChange', 'onChangeEnd'],
};
