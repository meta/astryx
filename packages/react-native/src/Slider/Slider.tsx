// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Slider — pick a number, or a lower and an upper number, by dragging thumbs (core Slider, single and range).
 * @input label, value + onChange (during the drag) + onChangeEnd (on release, with the value the owner renders), min, max, step, orientation, valueDisplay
 *   (tooltip | text | none), valueText and accessibilityStep (library additions: the value's words; a screen reader's step), marks, description, isOptional/isRequired, isLabelHidden, labelTooltip, status,
 *   isDisabled + disabledMessage; id/isHidden on the control
 * @output the label block (with the value as text), a token-drawn track, fill, marks and thumb, the status below
 * @position volume, price, percentage, a price range (`value: [number, number]`, minStepsBetweenThumbs)
 * RN/system control: iOS's UISlider (platform AstryxNativeSlider) under a native opt-in (the theme's
 *   `native.presentation`, iOS Default; the provider's `nativePresentation`, e.g. `{Slider: 'adaptive-native'}`; MediaScrubber
 *   asks for it itself) for the shapes it has — one thumb, horizontal, no marks, no disabled reason, and the tooltip value only under a
 *   theme that prefers platform controls (UISlider shows no bubble; Android draws Material's value indicator): the thumb is
 *   UIKit's, `onChange` hears its value at most every 100 ms and `onChangeEnd` the release. Otherwise drawn with Views and
 *   the responder system (React Native core has no slider). Touch follows core: only the thumb drags (past 10 px),
 *   the value follows the finger's travel, a tap on the track or a mark sets the value, a tap on a thumb sets nothing; a
 *   swipe from the track is released to a scrolling parent. In a range the nearest thumb moves, and stops against the other.
 * Accessibility: one adjustable element with min/max/now and increment/decrement actions (A §4.1); an action moves by
 *   `accessibilityStep` when given (a playback position by its skip interval), else by `step`. A range is two such
 *   elements, each named by the label and "Minimum value" or "Maximum value", with the other thumb as its limit.
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {
  AccessibilityActionEvent,
  GestureResponderEvent,
  HostInstance,
  LayoutChangeEvent,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {fieldAccessibility} from '../Field/internal/fieldA11y';
import {useFormOptionality} from '../internal/formLayout';
import {FieldShell} from '../Field/internal/FieldShell';
import {formatMessage, useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {isAndroid} from '../platform/constants';
import {useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormInteraction} from '../internal/interaction';
import {useTooltipTrigger} from '../internal/tooltip';
import {textRamp} from '../theme/typography';
import {resolveBackGesture, useDragOwner} from '../platform/dragOwner';
import {useHaptics} from '../platform/haptics';
import {sliderOwns} from './internal/owns';
import {useAstryx} from '../theme/useAstryx';
import {
  boundsOf,
  crossesDetent,
  fractionOf,
  hasDetents,
  moveThumb,
  nearestThumb,
  sameValues,
  snap,
  valueAt,
  type Range,
  type SliderValues,
} from './internal/value';
import type {SliderCoreProps} from './Slider.contract';
import {
  SLIDER_DRAG_SLOP,
  SLIDER_LONG_PRESS_MS,
  sliderMetrics,
  useSliderStyles,
} from './Slider.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {
  useNativeControl,
  usePresentation,
} from '../platform/presentation/usePresentation';
import {useAstryxContextValue} from '../theme/internal/state';
import {SliderPresentationContext} from './internal/presentation';
import {withInspectRef} from '../platform/inspect/registry';
import {reportUnknownProps} from '../../platform/src/warnings';

type SliderSharedProps = Omit<
  SliderCoreProps,
  'value' | 'onChange' | 'onChangeEnd' | 'minStepsBetweenThumbs' | 'valueText'
> &
  RNBaseProps;

/** A Slider with one thumb. */
export type SliderSingleProps = SliderSharedProps & {
  value: number;
  onChange?: (value: number) => void;
  onChangeEnd?: (value: number) => void;
  valueText?: string;
};

/** A Slider with two thumbs. */
export type SliderRangeProps = SliderSharedProps & {
  value: [number, number];
  onChange?: (value: [number, number]) => void;
  onChangeEnd?: (value: [number, number]) => void;
  minStepsBetweenThumbs?: number;
  valueText?: [string, string];
};

export type SliderProps = SliderSingleProps | SliderRangeProps;

const ACTIONS = [{name: 'increment'}, {name: 'decrement'}] as const;
const PASS_THROUGH = {pointerEvents: 'none'} as const;

interface Gesture {
  readonly startPage: number;
  readonly startFraction: number;
  readonly startValue: number;
  readonly onThumb: boolean;
  /** The press began on two thumbs that share a value: the first movement picks one, and either can take the drag. */
  readonly isShared: boolean;
  thumb: number;
  moved: boolean;
  dragging: boolean;
  last: SliderValues;
}

/** A screen-reader step: the values it started from, and those it sent to `onChange`. */
interface SentStep {
  readonly from: SliderValues;
  readonly to: SliderValues;
}

/**
 * One mark label (core: `nowrap`, centred on its tick with `translateX(-50%)`): one line at its own width, centred on
 * the tick once measured, and kept inside the track at the ends.
 */
function MarkLabel({
  at,
  trackLength,
  label,
}: {
  at: number;
  trackLength: number;
  label: string;
}): React.JSX.Element {
  const s = useSliderStyles();
  // Measured at the track's start (the whole track is available to it), then pinned to that width at its place. The
  // measurement belongs to these words in this type: a new label, or new type styles (text size, bold text, fonts and
  // theme rebuild the style sheet), measures again.
  const [measured, setMeasured] = React.useState<{
    label: string;
    words: unknown;
    width: number;
  } | null>(null);
  const width =
    measured !== null &&
    measured.label === label &&
    measured.words === s.markLabelWords
      ? measured.width
      : null;
  const place =
    width === null
      ? {start: 0}
      : {
          start: Math.max(0, Math.min(at - width / 2, trackLength - width)),
          width,
        };
  return (
    <View
      style={[s.markLabel, place, width === null && s.markLabelMeasuring]}
      onLayout={(event: LayoutChangeEvent) => {
        if (width === null) {
          setMeasured({
            label,
            words: s.markLabelWords,
            width: Math.ceil(event.nativeEvent.layout.width),
          });
        }
      }}>
      <Text
        style={s.markLabelWords}
        numberOfLines={1}
        {...textRamp('supporting')}>
        {label}
      </Text>
    </View>
  );
}

// One signature per form, so an inline `onChange` gets the type its `value` implies; the last takes either form.
export function Slider(props: SliderSingleProps): React.JSX.Element;
export function Slider(props: SliderRangeProps): React.JSX.Element;
export function Slider(props: SliderProps): React.JSX.Element;
export function Slider({
  label,
  value,
  onChange,
  onChangeEnd,
  min = 0,
  max = 100,
  step = 1,
  orientation = 'horizontal',
  valueDisplay = 'tooltip',
  valueText,
  accessibilityStep,
  marks,
  isDisabled = false,
  backGesture,
  disabledMessage,
  isOptional = false,
  isRequired = false,
  isLabelHidden = false,
  description,
  status,
  labelTooltip,
  id,
  isHidden,
  ...rest
}: SliderProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('Slider', inspectBase);
  // Only the range form types `minStepsBetweenThumbs`; without a second thumb it has nothing to keep apart.
  const {minStepsBetweenThumbs = 0, ...unread} =
    rest as Partial<SliderRangeProps>;
  if (__DEV__) {
    reportUnknownProps('Slider', unread);
  }
  const a = useAstryx();
  const s = useSliderStyles();
  const strings = useStrings();
  const form = useFormInteraction();
  useControlledWarning('Slider', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const metrics = sliderMetrics(a);
  const range: Range = {min, max, step};
  const vertical = orientation === 'vertical';
  // A drag owner (platform/dragOwner): a drag along the track is the Slider's, at the screen edge too (`ownsEdge`), so
  // JavaScript navigators, enclosing scroll views and the platform's back gestures leave it alone. The touch frame is
  // the gesture-owner view: a plain View unless a native bridge provides one.
  const drag = useDragOwner({
    owns: sliderOwns({vertical, isDisabled}),
    enabled: !isDisabled,
    ownsEdge: true,
    backGesture: resolveBackGesture('Slider', backGesture),
    isRTL: a.isRTL,
  });
  const OwnerView = drag.Frame;
  // The platform's slider (iOS UISlider) where asked for and the shape is one it has; the drawn slider otherwise.
  const presentation = usePresentation(
    'Slider',
    React.useContext(SliderPresentationContext),
  );
  const NativeSlider = useNativeControl('Slider');
  const themePresentation =
    useAstryxContextValue().inputs.theme.native?.presentation;
  // The tooltip value (the default): on Android Material's value indicator draws it; under a theme that prefers platform
  // controls (iOS Default) UISlider shows none, as iOS does (the value still reads to VoiceOver); an Astryx-designed theme
  // on iOS keeps its drawn bubble.
  const prefersPlatform =
    themePresentation !== undefined && themePresentation !== 'none';
  const tooltipNative =
    valueDisplay !== 'tooltip' || isAndroid() || prefersPlatform;
  const isRange = Array.isArray(value);
  const nativeShape =
    !isRange &&
    !vertical &&
    (marks === undefined || marks.length === 0) &&
    tooltipNative &&
    !(isDisabled && disabledMessage !== undefined);
  const native =
    presentation === 'native' && NativeSlider !== null && nativeShape
      ? NativeSlider
      : null;

  const ref = React.useRef<HostInstance>(null);
  useTargetAudit(ref, {component: 'Slider'});
  const trigger = useTooltipTrigger(
    isDisabled ? disabledMessage : undefined,
    ref,
  );
  const [length, setLength] = React.useState(0);
  const [draggedThumb, setDraggedThumb] = React.useState<number | null>(null);
  const gesture = React.useRef<Gesture | null>(null);
  const longPress = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(
    () => () => {
      if (longPress.current) {
        clearTimeout(longPress.current);
      }
    },
    [],
  );

  // `edge` haptic (capabilities/hapticMap): a thumb drag that reaches min or max plays it once per arrival (UIKit's
  // slider plays impactMedium at its ends). `select` at a detent: a mark the thumb lands on or passes, or every step of
  // a stepped slider (at most SLIDER_DETENT_MAX_STEPS steps), as a ticked UISlider and a picker tick. Taps on the track,
  // marks and accessibility steps play nothing.
  const haptics = useHaptics();
  const values: SliderValues = isRange
    ? value.map(each => snap(each, range))
    : [snap(value, range)];
  const fractions = values.map(each => fractionOf(each, range));
  // The callbacks take the form of `value`, which the props' union ties together and the destructured names do not.
  const report = (
    callback: SliderProps['onChange'],
    [first, second]: SliderValues,
  ) =>
    (callback as ((next: number | [number, number]) => void) | undefined)?.(
      isRange ? [first!, second!] : first!,
    );
  const emit = (next: SliderValues) => {
    form.markInteracted();
    report(onChange, next);
  };
  const move = (from: SliderValues, thumb: number, next: number) =>
    moveThumb(from, thumb, next, range, minStepsBetweenThumbs);
  // `onChangeEnd` reports the value the owner renders once it has answered `onChange`. The end of
  // an interaction asks for a render, which joins the owner's own update, and that commit reports its value once. A
  // screen-reader step whose commit changes nothing reports the value it sent: the owner may still change it later.
  const ended = React.useRef<{step: SentStep | null} | null>(null);
  const [, renderEnd] = React.useReducer((count: number) => count + 1, 0);
  const endInteraction = (sent: SentStep | null = null) => {
    ended.current = {step: sent};
    renderEnd();
  };
  // What the native slider is reporting, from its first event to its commit. Only a touch slides, and its slide ends just
  // before its commit, so the commit clears this. A screen-reader step sends a change, then a commit.
  const nativeChange = React.useRef<{
    from: SliderValues;
    isTouch: boolean;
  } | null>(null);
  // Reports to the owner, which is outside this component. Only the commit knows the value the owner renders, so no event
  // handler can report it.
  React.useLayoutEffect(() => {
    if (ended.current) {
      const {step: sent} = ended.current;
      ended.current = null;
      report(
        onChangeEnd,
        sent !== null && sameValues(values, sent.from) ? sent.to : values,
      );
    }
  });
  // How far (dp) a range thumb's own target reaches from its centre: the platform floor, less where the other is near.
  const reach =
    fractions.length > 1
      ? Math.max(
          metrics.thumb / 2,
          Math.min(
            metrics.grab,
            (Math.abs(fractions[1]! - fractions[0]!) * length) / 2,
          ),
        )
      : metrics.grab;
  const along = (event: GestureResponderEvent): number => {
    const {locationX, locationY} = event.nativeEvent;
    if (length <= 0) {
      return fractions[0]!;
    }
    if (vertical) {
      return 1 - (locationY - metrics.thumb / 2) / length;
    }
    const physical = (locationX - metrics.thumb / 2) / length;
    return a.isRTL ? 1 - physical : physical;
  };
  const pageOf = (event: GestureResponderEvent) =>
    vertical
      ? -event.nativeEvent.pageY
      : a.isRTL
        ? -event.nativeEvent.pageX
        : event.nativeEvent.pageX;

  const onGrant = (event: GestureResponderEvent) => {
    if (isDisabled) {
      longPress.current = setTimeout(
        () => trigger.onLongPress?.(),
        SLIDER_LONG_PRESS_MS,
      );
      return;
    }
    const at = along(event);
    const isCoincident = isRange && values[0] === values[1];
    const thumb = isCoincident
      ? at > fractions[0]!
        ? 1
        : 0
      : nearestThumb(fractions, at);
    const onThumb = Math.abs(at - fractions[thumb]!) * length <= metrics.grab;
    gesture.current = {
      startPage: pageOf(event),
      startFraction: at,
      startValue: values[thumb]!,
      onThumb,
      isShared: isCoincident && onThumb,
      thumb,
      moved: false,
      dragging: false,
      last: values,
    };
    if (onThumb) {
      haptics.prepare('edge');
      if (hasDetents(range, marks)) {
        haptics.prepare('select');
      }
    }
  };
  const onMove = (event: GestureResponderEvent) => {
    const g = gesture.current;
    if (!g || length <= 0 || g.last.length !== values.length) {
      return;
    }
    const travel = pageOf(event) - g.startPage;
    if (!g.moved && Math.abs(travel) > SLIDER_DRAG_SLOP) {
      g.moved = true;
      if (g.onThumb) {
        g.dragging = true;
        if (g.isShared) {
          g.thumb = travel > 0 ? 1 : 0;
        }
        setDraggedThumb(g.thumb);
      }
    }
    if (!g.dragging) {
      return;
    }
    const next = valueAt(
      fractionOf(g.startValue, range) + travel / length,
      range,
    );
    let from = values;
    const other = 1 - g.thumb;
    if (g.isShared && (g.thumb === 0 ? next > values[1]! : next < values[0]!)) {
      // Past the other thumb: the dragged one stops against it, and the other follows the finger on.
      from = [values[other]!, values[other]!];
      g.thumb = other;
      setDraggedThumb(other);
    }
    const moved = move(from, g.thumb, next);
    if (!sameValues(moved, g.last)) {
      const was = g.last[g.thumb]!;
      const now = moved[g.thumb]!;
      if (now !== was && (now === min || now === max)) {
        haptics.edge();
      } else if (crossesDetent(was, now, range, marks)) {
        haptics.select();
      }
      g.last = moved;
      emit(moved);
    }
  };
  const onEnd = (isRelease: boolean) => {
    if (longPress.current) {
      clearTimeout(longPress.current);
      longPress.current = null;
    }
    trigger.onPressOut?.();
    const g = gesture.current;
    gesture.current = null;
    if (!g) {
      return;
    }
    if (g.dragging) {
      setDraggedThumb(null);
      endInteraction();
      return;
    }
    if (isRelease && !g.moved && !g.onThumb) {
      // A tap on the track or a mark: the value is set when the finger lifts. A tap on a thumb changes nothing.
      const next = move(values, g.thumb, valueAt(g.startFraction, range));
      if (!sameValues(next, values)) {
        emit(next);
        endInteraction();
      }
    }
  };
  const onAccessibilityAction = (
    thumb: number,
    event: AccessibilityActionEvent,
  ) => {
    if (isDisabled) {
      return;
    }
    const direction =
      event.nativeEvent.actionName === 'increment'
        ? 1
        : event.nativeEvent.actionName === 'decrement'
          ? -1
          : 0;
    if (direction === 0) {
      return;
    }
    const stepped = snap(
      values[thumb]! +
        direction *
          (accessibilityStep !== undefined && accessibilityStep > 0
            ? accessibilityStep
            : step),
      range,
    );
    const next = move(values, thumb, stepped);
    if (sameValues(next, values)) {
      return;
    }
    emit(next);
    endInteraction({from: values, to: next});
  };

  // FormLayout `defaultOptionality: 'required'` makes every field not marked optional required (core).
  const optionality = useFormOptionality(isRequired, isOptional);
  const nameOf = (thumbName?: string) =>
    fieldAccessibility(strings, {
      ...(thumbName !== undefined
        ? {groupLabel: label, label: thumbName}
        : {label}),
      isRequired: optionality.isRequired,
      status,
      description,
      disabledMessage,
      isDisabled,
    });
  const a11y = nameOf();
  const hidden = isHidden !== undefined ? {isHidden} : null;
  const control = baseTargetProps(inspectBase);
  // The caller's words for the value (a time, a price), else the number in the locale's digits (every step digit kept).
  const givenWords = Array.isArray(valueText) ? valueText : [valueText];
  const words = values.map((each, index) => {
    const given = givenWords[index];
    return given !== undefined && given !== ''
      ? given
      : formatNumber(strings, each, {maximumFractionDigits: 20});
  });
  /** What a screen reader gets for one thumb: the control itself, or each thumb of a range. */
  const adjustable = (index: number) => {
    const [low, high] = boundsOf(values, index, range, minStepsBetweenThumbs);
    const name = isRange
      ? nameOf(index === 0 ? strings.minimumThumb : strings.maximumThumb)
      : a11y;
    return {
      accessible: true,
      accessibilityRole: 'adjustable',
      accessibilityLabel: name.accessibilityLabel,
      ...(name.accessibilityHint !== undefined
        ? {accessibilityHint: name.accessibilityHint}
        : null),
      accessibilityState: {disabled: isDisabled},
      accessibilityValue: {
        min: low,
        max: high,
        now: values[index]!,
        text: words[index]!,
      },
      accessibilityActions: isDisabled ? [] : ACTIONS,
      onAccessibilityAction: (event: AccessibilityActionEvent) =>
        onAccessibilityAction(index, event),
    } as const;
  };
  const offset = (at: number, size: number) => at * length - size / 2;
  const along2d = (at: number, size: number) =>
    vertical ? {bottom: offset(at, size)} : {start: offset(at, size)};

  const fillStart = isRange ? fractions[0]! * length : 0;
  const fillLength = Math.max(
    0,
    fractions[fractions.length - 1]! * length - fillStart,
  );

  const NativeTrackView = native;
  // The base props and the inspector's ref sit on a wrapper (the native control takes neither), so the inspector and the
  // target audit find the control on this path too.
  const nativeTrack =
    NativeTrackView !== null ? (
      <View
        {...control}
        ref={withInspectRef(control, ref)}
        style={[s.nativeTrack, control.style]}>
        <NativeTrackView
          value={values[0]!}
          min={min}
          max={max}
          step={step}
          onSlidingChange={isSliding => {
            if (isSliding) {
              nativeChange.current = {from: values, isTouch: true};
            }
          }}
          onChange={next => {
            nativeChange.current ??= {from: values, isTouch: false};
            if (next !== values[0]) {
              emit([next]);
            }
          }}
          onChangeEnd={next => {
            const {from, isTouch} = nativeChange.current ?? {
              from: values,
              isTouch: false,
            };
            nativeChange.current = null;
            if (next !== values[0]) {
              emit([next]);
            }
            endInteraction(isTouch ? null : {from, to: [next]});
          }}
          isDisabled={isDisabled}
          isRTL={a.isRTL}
          showsValueIndicator={valueDisplay === 'tooltip'}
          colorScheme={a.mode}
          // A theme that prefers the platform's controls (iOS Default) keeps UIKit's tint; others fill with the accent.
          {...(prefersPlatform
            ? null
            : {minimumTrackTint: a.tokens.color.accent})}
          accessibilityLabel={a11y.accessibilityLabel}
          {...(a11y.accessibilityHint !== undefined
            ? {accessibilityHint: a11y.accessibilityHint}
            : null)}
          accessibilityValueText={words[0]!}
          accessibilityStep={
            accessibilityStep !== undefined && accessibilityStep > 0
              ? accessibilityStep
              : step
          }
          // The wrapper carries `id` (the base props); the native slider gets its own test id.
          {...(id !== undefined ? {testID: `${id}-native`} : null)}
        />
      </View>
    ) : null;

  return (
    <FieldShell
      label={label}
      isLabelHidden={isLabelHidden}
      isDisabled={isDisabled}
      isOptional={isOptional}
      isRequired={isRequired}
      labelTooltip={labelTooltip}
      description={description}
      exposure="control"
      status={status}
      statusVariant="detached"
      overlapSize={null}
      rootProps={baseTargetProps({...hidden})}
      trailing={
        valueDisplay === 'text' ? (
          <Text
            style={[s.value, isDisabled && s.valueDisabled]}
            accessibilityElementsHidden
            importantForAccessibility="no"
            {...textRamp('label')}>
            {isRange
              ? formatMessage(strings.sliderRangeValue, {
                  start: words[0]!,
                  end: words[1]!,
                })
              : words[0]}
          </Text>
        ) : null
      }>
      {nativeTrack ?? (
        <OwnerView
          {...drag.frameProps}
          {...control}
          ref={withInspectRef(control, ref)}
          {...(isRange ? null : adjustable(0))}
          {...drag.touchProps}
          onStartShouldSetResponder={() => true}
          onResponderTerminationRequest={() =>
            gesture.current?.dragging !== true
          }
          onResponderGrant={onGrant}
          onResponderMove={onMove}
          onResponderRelease={() => onEnd(true)}
          onResponderTerminate={() => onEnd(false)}
          style={[
            s.area,
            vertical ? s.areaVertical : s.areaHorizontal,
            control.style,
          ]}>
          <View
            {...PASS_THROUGH}
            onLayout={(event: LayoutChangeEvent) =>
              setLength(
                vertical
                  ? event.nativeEvent.layout.height
                  : event.nativeEvent.layout.width,
              )
            }
            style={[s.track, vertical ? s.trackVertical : s.trackHorizontal]}>
            <View
              {...PASS_THROUGH}
              style={[
                s.fill,
                isDisabled && s.fillDisabled,
                vertical
                  ? [s.fillVertical, {bottom: fillStart, height: fillLength}]
                  : [s.fillHorizontal, {start: fillStart, width: fillLength}],
              ]}
            />
            {(marks ?? []).map(mark => {
              const at = fractionOf(mark.value, range);
              return (
                <View
                  key={`mark-${mark.value}`}
                  {...PASS_THROUGH}
                  style={[
                    s.mark,
                    vertical ? s.markCrossVertical : s.markCross,
                    along2d(at, metrics.mark),
                    mark.value <= values[values.length - 1]! &&
                      (!isRange || mark.value >= values[0]!) &&
                      (isDisabled ? s.markFilledDisabled : s.markFilled),
                  ]}
                />
              );
            })}
            {fractions.map((fraction, index) => (
              <View
                key={index === 0 ? 'thumb' : 'thumb-upper'}
                {...PASS_THROUGH}
                style={[
                  s.thumb,
                  isDisabled && s.thumbDisabled,
                  vertical ? s.thumbOffsetCrossVertical : s.thumbOffsetCross,
                  along2d(fraction, metrics.thumb),
                ]}>
                {valueDisplay === 'tooltip' && draggedThumb === index ? (
                  <View
                    {...PASS_THROUGH}
                    style={s.bubbleLane}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants">
                    <View
                      testID={id !== undefined ? `${id}-bubble` : undefined}
                      style={s.bubble}>
                      <Text
                        style={s.bubbleWords}
                        numberOfLines={1}
                        {...textRamp('supporting')}>
                        {words[index]}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>
            ))}
            {isRange
              ? fractions.map((fraction, index) => (
                  <View
                    key={index === 0 ? 'target' : 'target-upper'}
                    {...(id !== undefined
                      ? {testID: `${id}-${index === 0 ? 'minimum' : 'maximum'}`}
                      : null)}
                    {...adjustable(index)}
                    style={[
                      vertical ? s.targetVertical : s.targetHorizontal,
                      along2d(fraction, reach * 2),
                      vertical ? {height: reach * 2} : {width: reach * 2},
                    ]}
                  />
                ))
              : null}
          </View>
        </OwnerView>
      )}
      {native === null && !vertical && marks?.some(mark => mark.label) ? (
        <View
          style={s.markLabels}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {marks.map(mark =>
            mark.label ? (
              <MarkLabel
                key={`label-${mark.value}`}
                at={fractionOf(mark.value, range) * length}
                trackLength={length}
                label={mark.label}
              />
            ) : null,
          )}
        </View>
      ) : null}
    </FieldShell>
  );
}
