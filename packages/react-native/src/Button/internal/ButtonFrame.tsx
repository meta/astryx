// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Button/internal/ButtonFrame.tsx
 * @input The resolved props of Button or IconButton and the caller's size style
 * @output The pressable: press, link, loading, disabled, tooltip, focus, width and elevation semantics in one place
 * @position Shared by Button and IconButton (the reference press control for later batches). Each public component
 *   maps its own contract onto these props, so both behave the same way.
 *
 * Semantics (core Button/IconButton docs, A §1.4):
 * - press → onClick, then `href` through the app's opener (useOpenURL); role `link` when enabled with an href
 *   the navigation rule accepts (isAcceptedHref); a rejected href (`javascript:` …) is inert and the frame stays a button.
 * - isDisabled → no press, `disabled` state, dimmed by colour tokens (never opacity). With a tooltip the
 *   Pressable stays enabled so the long press can still show it (core keeps it focusable).
 * - isLoading → busy; presses swallowed unless isInterruptible; still focusable; "loading" announced after mount;
 *   the ring takes the icon's place, or is drawn over the label, which keeps its width.
 * - inside a connected group (src/internal/connectedGroup.ts: ButtonGroup, InputGroup) → disabled with the group;
 *   shared corners squared (ButtonGroup) or border/radius/shadow left to the group (InputGroup addons).
 * - tooltip → the accessibility hint unless it repeats the name; a long press shows it only while the button cannot act
 *   (disabled or busy): an acting button's hold fires on release, as one without a tooltip does (useTooltipTrigger, R3);
 *   without one, the words of a catalog Tooltip wrapped around the button are the hint (useWrappedTooltipHint).
 * - press shrink (usePressScale, core `pressable`): to PRESS_SCALE while pressed; never while blocked (core `inactive`:
 *   disabled or busy) or in a group that owns its members' press (ButtonGroup).
 * - toggle (IconButton `isPressed`, gap wave 3; core ToggleButton's names): the press calls `onPressedChange` with the
 *   next state before `onClick`, plays the `toggle` haptic moment, and the frame is a toggle button (iOS togglebutton
 *   with `checked`; Android button with `selected`, internal/platformRoles), never a link. Pressed draws ToggleButton's
 *   pressed fill on the secondary and ghost looks and the pressed icon; a ghost toggle with a pressed icon keeps no fill.
 * - label lines (internal/labelLayout): the label wraps and the button grows taller when its width is limited, at every
 *   text size (UIKit's and SwiftUI's buttons, measured on the iOS 26/27 simulator); in a compact place (a bar, a
 *   connected group, SearchField's Cancel) it stays on one line, truncated, its growth with the text size optionally capped.
 * - the icon slot takes a shared icon name or a React element (core's slot is ReactNode); an element is drawn as given,
 *   inside the slot size and the button's ink, so a library Icon element picks both up. `iconFrame` (IconButton `xl`)
 *   gives the slot's icons a larger, text-scaled side (src/internal/iconFrame.ts).
 */
import React from 'react';
import {Text as RNText, useWindowDimensions, View} from 'react-native';
import type {HostInstance, TextLayoutEvent, ViewStyle} from 'react-native';
import type {ColorValue as AstryxColor} from '../../theme/generated/Tokens';
import type {RNBaseProps} from '../../contract/base';
import {Icon} from '../../Icon/Icon';
import {
  composeLabel,
  noteActivation,
  useAccessibilityFocusTarget,
  useAnnounceOnChange,
  useTargetAudit,
} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {usePosition} from '../../internal/composition';
import {
  connectedMemberStyle,
  connectedSeamStyle,
  useConnectedGroup,
} from '../../internal/connectedGroup';
import {isAcceptedHref} from '../../internal/href';
import {useOpenURL} from '../../internal/link';
import {IconFrameContext} from '../../internal/iconFrame';
import {
  toggleButtonAccessibility,
  withExpandedState,
} from '../../internal/platformRoles';
import {SlotSizeContext} from '../../internal/size';
import {
  pressHint,
  useTooltipTrigger,
  useWrappedTooltipHint,
} from '../../internal/tooltip';
import {useStrings} from '../../i18n/strings';
import type {IconName} from '../../icons/registry';
import {useHaptics} from '../../platform/haptics';
import {useHitSlop} from '../../platform/hitTarget';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {cornerRadiiOf} from '../../platform/useRowPressFeedback';
import {AnimatedPressable} from '../../platform/Pressable';
import {usePressScale} from '../../platform/usePressScale';
import {Spinner} from '../../Spinner/Spinner';
import {ButtonCapsuleContext, CAPSULE_RADIUS} from './capsule';
import {StackContext, useParentStack} from '../../Stack/internal/StackFrame';
import {parentStretches} from '../../Stack/internal/selfAlign';
import {SurroundingText} from '../../internal/surroundingText';
import {withoutPadding} from '../../theme/componentOverrides';
import {usePressableOverrides} from '../../theme/internal/usePressableOverrides';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {useToggleButtonStyles} from '../../ToggleButton/ToggleButton.styles';
import type {ButtonCoreProps} from '../Button.contract';
import {
  BUTTON_ICON_SLOT,
  BUTTON_SPINNER_SIZE,
  useButtonStyles,
} from '../Button.styles';
import {ButtonElevationOwnerContext} from './group';
import {breaksInsideAWord} from '../../internal/wordBreak';
import {
  CompactLabelContext,
  cappedLabelStyle,
  wordFitTextScale,
} from './labelLayout';
import {withInspectRef} from '../../platform/inspect/registry';
import {
  LargeContentGlyph,
  largeContentProps,
} from '../../internal/largeContent';

/** The contract props both buttons share, defaults applied (`size` already resolved against the slot size). */
type Given<K extends keyof ButtonCoreProps> = {
  [P in K]-?: ButtonCoreProps[P] | undefined;
};
type SharedProps = Required<
  Pick<
    ButtonCoreProps,
    | 'label'
    | 'variant'
    | 'size'
    | 'elevation'
    | 'isLoading'
    | 'isInterruptible'
    | 'isDisabled'
  >
> &
  Given<'width' | 'tooltip' | 'onClick' | 'href'>;

/** What an icon slot draws: a shared icon name, or (IconButton, gap wave 3) a React element drawn as given. */
export type ButtonFrameIcon = IconName | React.ReactElement;

/** A toggle's state (IconButton `isPressed`, gap wave 3), with core ToggleButton's names. */
export interface ButtonFrameToggle {
  isPressed: boolean;
  onPressedChange: ((isPressed: boolean) => void) | undefined;
  pressedIcon: ButtonFrameIcon | undefined;
}

export interface ButtonFrameProps extends SharedProps {
  component: 'Button' | 'IconButton';
  icon: ButtonFrameIcon | undefined;
  /** Button shows its label; IconButton keeps it as the accessible name only. */
  isLabelVisible: boolean;
  /** The caller's size table entry (Button: height + padding; IconButton: a square). */
  sizeStyle: ViewStyle;
  /** Set for a toggle (IconButton `isPressed` defined). */
  toggle?: ButtonFrameToggle;
  /** A larger, already text-scaled side (dp) for the slot's icons (IconButton `xl`). */
  iconFrame?: number;
  /** IconButton `count` (library addition, gap wave 4): words drawn after the glyph and read after the label. */
  countText?: string;
  /**
   * IconButton `surface="glass"` (library addition): the material layer drawn behind the glyph, the fill that replaces the
   * variant's (transparent over a material) and the ink. Undefined keeps the variant's look. `wrap` (the engine's
   * GlassView: platform/capabilities/GlassSurface) puts the button's content inside the glass, so interactive glass
   * responds to the press; it replaces `backdrop`.
   */
  surface?: {
    backdrop: React.ReactNode;
    fill: ViewStyle;
    ink: AstryxColor;
    radius: number;
    wrap?: (content: React.ReactNode) => React.ReactNode;
  };
  /** Whether `countText` is drawn (default true); it is always part of the spoken name. */
  isCountVisible?: boolean;
  /** The accessibility hint, in place of the tooltip-derived one (IconButton `hint`, `accessibilityHint`). */
  hint?: string;
  /**
   * Whether the menu or popover the button opens is showing (`aria-expanded`); undefined says no expanded state.
   */
  expanded?: boolean;
  /** What pressing opens (`aria-haspopup`): 'menu' gives the menu word as the hint unless the button has its own (it comes before a tooltip's words). */
  popup?: 'menu' | 'dialog';
  /** The spoken name, in place of the composed one (`accessibilityLabel`: internal/accessibleNameOverride). */
  name?: string;
  /** iOS: the words the large content viewer shows for a control that keeps one size at every text size (a glass circle). */
  largeContentTitle?: string;
  base: RNBaseProps;
}

/** A slot icon: a name becomes a library Icon; an element is drawn as given. */
function slotIcon(icon: ButtonFrameIcon): React.ReactNode {
  return typeof icon === 'string' ? <Icon icon={icon} /> : icon;
}

export function ButtonFrame(props: ButtonFrameProps): React.JSX.Element {
  const {
    component,
    label,
    isLabelVisible,
    icon,
    variant,
    size,
    sizeStyle,
    elevation,
    isLoading,
    isInterruptible,
    isDisabled: isDisabledProp,
    width,
    tooltip,
    onClick,
    href,
    toggle,
    iconFrame,
    countText,
    isCountVisible = true,
    hint: ownHint,
    expanded,
    popup,
    name,
    surface,
    largeContentTitle,
    base,
  } = props;
  const s = useButtonStyles();
  const t = useToggleButtonStyles();
  const haptics = useHaptics();
  const a = useAstryx();
  const strings = useStrings();
  const openURL = useOpenURL();
  const stack = useParentStack();
  const group = useConnectedGroup();
  // The label wraps when the button's width is limited (UIKit and SwiftUI buttons do, at every text size); a compact
  // place (a bar, a connected group, SearchField's Cancel) keeps one line, its growth optionally capped (labelLayout).
  const compactLabel = React.useContext(CompactLabelContext);
  const isSingleLine = compactLabel !== null || group !== null;
  const {fontScale, width: windowWidth} = useWindowDimensions();
  const position = usePosition();
  const groupOwnsElevation =
    React.useContext(ButtonElevationOwnerContext) || group?.join === 'flush';
  const isDisabled = isDisabledProp || group?.isDisabled === true;

  // One ref serves the hit floor, the audit and the tooltip anchor (rn-library.md section 3.2).
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {component, hitSlop});
  // An owner that wants screen-reader focus here (AlertDialog's Cancel) learns the view through context.
  useAccessibilityFocusTarget(ref);
  const tooltipTrigger = useTooltipTrigger(tooltip, ref, {
    hasAction: !(isDisabled || (isLoading && !isInterruptible)),
  });
  // Inside a catalog Tooltip the wrapper's words are the hint (unless the button has its own tooltip).
  const wrappedHint = useWrappedTooltipHint();
  // React Native has no aria-haspopup, so a menu trigger's hint names what opens, ahead of its tooltip's words.
  const hint =
    ownHint ??
    (popup === 'menu' ? strings.menu : undefined) ??
    pressHint(tooltipTrigger.accessibilityHint, wrappedHint, label);
  useAnnounceOnChange(isLoading ? strings.loading : undefined);
  const [isFocused, setFocused] = React.useState(false);
  // Theme component overrides (DECISIONS I13): after the component's own styles, before the caller's. An icon-only square keeps
  // its own padding (a themed padding would squeeze the glyph; core grows the square instead).
  const isBlocked = isDisabled || (isLoading && !isInterruptible);
  const pressable = usePressableOverrides(
    'Button',
    {variant, size, disabled: isDisabled},
    {
      fontWeight: a.tokens.font.weight.medium,
      currentColor: isDisabled ? s.disabledWords.color : s.words[variant].color,
    },
    isBlocked,
  );
  const o = pressable.styles;
  const themed =
    isLabelVisible || o.root === undefined ? o.root : withoutPadding(o.root);
  const labelStyle = React.useMemo(
    () => (o.text === undefined ? s.label : {...s.label, ...o.text}),
    [s.label, o.text],
  );
  // A wrapping label never breaks inside a word (labelLayout wordFitTextScale): above the default text size, a layout
  // the platform broke inside a word steps the label's type down, one step per layout, until the word fits. The steps
  // start over for new words, a new text size or a new window width.
  const wordFitKey = `${label}|${fontScale}|${windowWidth}`;
  const [wordFit, setWordFit] = React.useState<{
    key: string;
    scale: number;
  } | null>(null);
  const wordFitScale =
    !isSingleLine && wordFit?.key === wordFitKey ? wordFit.scale : undefined;
  const onLabelTextLayout =
    !isSingleLine && fontScale > 1
      ? (event: TextLayoutEvent) => {
          if (
            !breaksInsideAWord(
              label,
              event.nativeEvent.lines.map(line => line.text),
            )
          ) {
            return;
          }
          const next = wordFitTextScale(wordFitScale ?? fontScale);
          if (next !== null) {
            setWordFit({key: wordFitKey, scale: next});
          }
        }
      : undefined;
  const cappedLabel = cappedLabelStyle(
    labelStyle,
    fontScale,
    isSingleLine ? compactLabel?.maxTextScale : wordFitScale,
  );
  // Drawn glass under Reduce Bright Effects (iOS 26.4) in a dark appearance: the press dims instead of brightening the
  // glass at the tap (the setting asks native glass not to brighten); a response stays even without the press shrink.
  const dimsPress =
    surface !== undefined && a.isReduceBrightEffects && a.mode === 'dark';
  // A capsule frame (internal: PasteButton shape="capsule") rounds its ends whatever the theme's radius.
  const isCapsule =
    React.useContext(ButtonCapsuleContext) && surface === undefined;
  const feedback = usePressFeedback(
    surface !== undefined
      ? surface.radius
      : isCapsule
        ? CAPSULE_RADIUS
        : typeof themed?.borderRadius === 'number'
          ? themed.borderRadius
          : a.tokens.radius.element,
    dimsPress ? {dims: true} : undefined,
  );

  const isLink =
    toggle === undefined &&
    href !== undefined &&
    !isDisabled &&
    isAcceptedHref(href);
  const pressScale = usePressScale({
    isInactive: isBlocked || group?.isMemberPressScaled === false,
  });
  const onPressIn = () => {
    pressable.onPressIn();
    pressScale.onPressIn();
  };
  const onPressOut = () => {
    tooltipTrigger.onPressOut?.();
    pressable.onPressOut();
    pressScale.onPressOut();
  };
  const onPress = () => {
    if (isBlocked) {
      return;
    }
    noteActivation(ref.current);
    if (toggle !== undefined) {
      // A toggle, not a plain tap: the pressed state flips (capabilities/hapticMap `toggle`, as ToggleButton).
      haptics.toggle(!toggle.isPressed);
      toggle.onPressedChange?.(!toggle.isPressed);
    }
    onClick?.();
    if (isLink) {
      openURL(href);
    }
  };
  const isPressed = toggle?.isPressed === true;
  const glyph = isPressed ? (toggle?.pressedIcon ?? icon) : icon;
  // ToggleButton's pressed fill on the looks a toggle draws as ghost or neutral; a ghost toggle whose pressed icon carries
  // the state (a bare Like or Save glyph) keeps no fill. Primary and destructive keep their solid fill.
  const pressedFill =
    toggle === undefined ||
    !isPressed ||
    variant === 'primary' ||
    variant === 'destructive' ||
    (variant === 'ghost' && toggle.pressedIcon !== undefined)
      ? null
      : isDisabled
        ? t.fill.disabledPressed
        : t.fill.pressed;
  const toggleA11y =
    toggle === undefined
      ? null
      : toggleButtonAccessibility({strings: strings, isPressed: isPressed});
  const accessibilityValue = withExpandedState(toggleA11y?.accessibilityValue, {
    expanded,
    strings,
  });

  const wordsColor =
    surface !== undefined
      ? isDisabled
        ? s.disabledWords.color
        : surface.ink
      : ((isDisabled ? undefined : o.text?.color) ??
        (isDisabled ? s.disabledWords.color : s.words[variant].color));
  const inRow = stack?.flow === 'row';
  // A member of a vertical connected group stretches to the widest member (core: the group column's default stretch),
  // so the group keeps one straight trailing edge (example audit A1).
  const placement =
    width === 'fill' || (group?.orientation === 'vertical' && !inRow)
      ? inRow
        ? s.placement.rowFill
        : s.placement.columnFill
      : inRow
        ? s.placement.rowContent
        : parentStretches(stack)
          ? s.placement.columnContent
          : s.placement.columnContentAligned;
  const ring = (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {/* The wrapper is a plain View: the ring reads no stack there, not the stack around the button (selfAlign). */}
      <StackContext.Provider value={null}>
        <Spinner size={BUTTON_SPINNER_SIZE[size]} shade="inherit" />
      </StackContext.Provider>
    </View>
  );
  // A fixed-size control's glyph is also its Large Content Viewer image (iOS, src/internal/largeContent.tsx).
  const leading =
    glyph === undefined ? null : isLoading ? (
      ring
    ) : largeContentTitle !== undefined ? (
      <LargeContentGlyph>{slotIcon(glyph)}</LargeContentGlyph>
    ) : (
      slotIcon(glyph)
    );
  const ringOverLabel = isLoading && glyph === undefined;
  const baseProps = baseTargetProps(base);

  return (
    <AnimatedPressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={onPress}
      onLongPress={tooltipTrigger.onLongPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      // Only `disabled: true` is passed: Pressable writes its `disabled` prop over accessibilityState.disabled.
      {...(isDisabled && tooltip === undefined ? {disabled: true} : null)}
      {...(isBlocked ? null : {android_ripple: feedback.androidRipple})}
      accessibilityRole={
        toggleA11y?.accessibilityRole ?? (isLink ? 'link' : 'button')
      }
      accessibilityLabel={name ?? composeLabel(strings, [label, countText])}
      {...(hint !== undefined ? {accessibilityHint: hint} : null)}
      {...(largeContentTitle !== undefined
        ? largeContentProps(largeContentTitle)
        : null)}
      accessibilityState={{
        ...toggleA11y?.accessibilityState,
        ...(expanded !== undefined ? {expanded} : null),
        disabled: isBlocked,
        busy: isLoading,
      }}
      {...(accessibilityValue !== undefined ? {accessibilityValue} : null)}
      style={[
        s.root,
        // Placement before the size: a row's `minWidth: 0` (labels may truncate) must not cancel an icon-only
        // button's square (IconButton's `minWidth`), which would collapse it to its glyph inside an HStack or Toolbar.
        placement,
        sizeStyle,
        surface !== undefined
          ? surface.fill
          : isDisabled
            ? s.disabledFill[variant]
            : s.fill[variant],
        pressedFill,
        !groupOwnsElevation && s.shadow[elevation],
        // The theme layer sits under the group's squared corners and addon border (a connected group keeps its seams).
        themed,
        // A glass or muted circle keeps its own fill and stays a circle whatever the theme's Button layer above sets (a
        // theme's transparent IconButton fill would otherwise erase the muted circle).
        surface !== undefined && [surface.fill, pressedFill],
        surface !== undefined && {borderRadius: surface.radius},
        isCapsule && {borderRadius: CAPSULE_RADIUS},
        connectedMemberStyle(group, position),
        connectedSeamStyle(
          group,
          position,
          variant === 'primary' || variant === 'destructive',
        ),
        // Android: the rectangular ripple is cut to the button's own corners (platform/usePressFeedback).
        feedback.clip,
        isFocused && s.focusRing,
        isFocused && variant === 'destructive' && s.destructiveFocusRing,
        baseProps.style,
        pressScale.style,
      ]}>
      {state => (
        <SlotSizeContext.Provider
          value={iconFrame === undefined ? BUTTON_ICON_SLOT[size] : 'lg'}>
          <SurroundingText color={wordsColor} textStyle={labelStyle}>
            {surface?.wrap !== undefined ? null : surface?.backdrop}
            {wrapContent(
              surface?.wrap,
              <>
                {iconFrame === undefined ? (
                  leading
                ) : (
                  <IconFrameContext.Provider value={iconFrame}>
                    {leading}
                  </IconFrameContext.Provider>
                )}
                {isLabelVisible ? (
                  <RNText
                    style={[
                      labelStyle,
                      !isSingleLine && s.wrappedLabel,
                      {color: wordsColor},
                      cappedLabel,
                      ringOverLabel && s.concealedLabel,
                    ]}
                    {...(isSingleLine
                      ? {numberOfLines: 1, ellipsizeMode: 'tail' as const}
                      : null)}
                    {...(onLabelTextLayout
                      ? {onTextLayout: onLabelTextLayout}
                      : null)}
                    {...(cappedLabel ? null : textRamp('label'))}>
                    {label}
                  </RNText>
                ) : null}
                {ringOverLabel && isLabelVisible ? (
                  <View style={s.loadingOverlay}>{ring}</View>
                ) : null}
                {ringOverLabel && !isLabelVisible ? ring : null}
                {countText !== undefined && isCountVisible ? (
                  <RNText
                    style={[labelStyle, s.count, {color: wordsColor}]}
                    numberOfLines={1}
                    {...textRamp('label')}>
                    {countText}
                  </RNText>
                ) : null}
              </>,
            )}
            {/* Inside interactive glass (`surface.wrap`) the glass is the press response (the reference app draws no overlay on it). */}
            {isBlocked || surface?.wrap !== undefined
              ? null
              : feedback.overlay(
                  state,
                  cornerRadiiOf(connectedMemberStyle(group, position)),
                )}
          </SurroundingText>
        </SlotSizeContext.Provider>
      )}
    </AnimatedPressable>
  );
}

/** The button's content, inside the surface's glass when it has one (`surface.wrap`). */
function wrapContent(
  wrap: ((content: React.ReactNode) => React.ReactNode) | undefined,
  content: React.ReactNode,
): React.ReactNode {
  return wrap !== undefined ? wrap(content) : content;
}
