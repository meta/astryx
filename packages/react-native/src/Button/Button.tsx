// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Button — a labelled action (core Button). The reference press control for the library.
 * @input label, variant, size, elevation, icon, width, isLoading, isInterruptible, isDisabled, tooltip, onClick,
 *   href, presentation, the web's aria-expanded and aria-haspopup (a menu or popover trigger); id/isHidden
 * @output a Pressable with the label (and leading icon), role button (link with href), busy/disabled states
 * @position anywhere an action is offered; in a row it shrinks and truncates its label; `size` follows an
 *   owner's slot size (SizeProvider) when not given
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: React Native `Pressable` — RN's `Button` was considered and rejected: it cannot carry the
 * theme (fill, radius, type) and has no icon, loading or busy state. Press feedback is the platform's own
 * (ripple on Android, overlay on iOS) through usePressFeedback, with core's press shrink (usePressScale).
 * Native presentation: `presentation` `native` / `adaptive-native`, or the
 *   provider's `nativePresentation`, draws the OS button instead (UIButton.Configuration
 *   on iOS, a Material 3 button on Android, through the platform package); default where no host exists and inside a
 *   connected group.
 * Composition: shared engine in Button/internal/ButtonFrame.tsx; icon slot sized via SlotSizeContext.
 */
import React from 'react';
import {BarContentContext} from '../internal/barContent';
import type {RNBaseProps} from '../contract/base';
import {useConnectedGroup} from '../internal/connectedGroup';
import {useSlotSize} from '../internal/size';
import {
  useNativeControl,
  usePresentation,
} from '../platform/presentation/usePresentation';
import type {ButtonCoreProps} from './Button.contract';
import {
  GLASS_BUTTON_GAP,
  GLASS_BUTTON_PADDING,
  useButtonStyles,
} from './Button.styles';
import {useGlassSurface} from '../IconButton/internal/glass';
import {isAndroid, MIN_TOUCH_TARGET} from '../platform/constants';
import {warnIfNameHidesVisibleWords} from '../internal/accessibleNameOverride';
import {ButtonFrame} from './internal/ButtonFrame';
import {NativeButtonFrame} from './internal/NativeButtonFrame';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {markWordContent} from '../internal/slots/wordContent';

export type ButtonProps = ButtonCoreProps & RNBaseProps;

/**
 * Inside an AppHeader's bar (content the header hosts as a view) the button draws the bar's look, through the header's
 * context; elsewhere its own.
 */
export function Button({...props}: ButtonProps): React.JSX.Element {
  useInspectable('Button', props, props.variant ?? 'secondary', props.size);
  const bar = React.useContext(BarContentContext);
  return bar !== null ? bar.button(props) : <ButtonBody {...props} />;
}

function ButtonBody({
  label,
  variant = 'secondary',
  size,
  elevation = 'none',
  isLoading = false,
  isInterruptible = false,
  isDisabled = false,
  icon,
  width,
  tooltip,
  onClick: onClickProp,
  onPress,
  href,
  presentation,
  accessibilityLabel,
  accessibilityHint,
  isPressed,
  onPressedChange,
  'aria-expanded': ariaExpanded,
  'aria-haspopup': ariaHasPopup,
  surface = 'default',
  ...base
}: ButtonProps): React.JSX.Element {
  const onClick = pressHandler(onPress, onClickProp);
  warnIfNameHidesVisibleWords('Button', accessibilityLabel, label);
  const spoken = {
    ...(accessibilityLabel !== undefined && accessibilityLabel !== ''
      ? {name: accessibilityLabel}
      : null),
    ...(accessibilityHint !== undefined && accessibilityHint !== ''
      ? {hint: accessibilityHint}
      : null),
  };
  const s = useButtonStyles();
  // The explicit size wins, then the owner's slot size, then md (core default).
  const resolvedSize = useSlotSize(size, 'md');
  // A connected group (ButtonGroup, InputGroup) owns its members' seams, which an OS button cannot share.
  const group = useConnectedGroup();
  const resolvedPresentation = usePresentation(
    'Button',
    group === null ? presentation : 'default',
  );
  const Native = useNativeControl('Button');
  // surface="glass": IconButton's glass as a capsule with the words (and icon) in it: the touch target tall at least, and
  // taller as the words grow (they wrap, never cut).
  const glass = useGlassSurface(
    surface === 'glass',
    variant,
    resolvedSize,
    base.id,
    {
      height: MIN_TOUCH_TARGET,
      paddingHorizontal: GLASS_BUTTON_PADDING,
      gap: GLASS_BUTTON_GAP,
    },
  );
  // A toggle draws the Astryx button (the OS button has no pressed state), and so do glass (the OS button has none) and
  // a menu's trigger (the OS button carries no expanded state or popup hint).
  if (
    resolvedPresentation === 'native' &&
    Native !== null &&
    isPressed === undefined &&
    ariaExpanded === undefined &&
    ariaHasPopup === undefined &&
    glass === undefined
  ) {
    return (
      <NativeButtonFrame
        Native={Native}
        label={label}
        variant={variant}
        size={resolvedSize}
        elevation={elevation}
        isLoading={isLoading}
        isInterruptible={isInterruptible}
        isDisabled={isDisabled}
        icon={icon}
        width={width}
        tooltip={tooltip}
        onClick={onClick}
        href={href}
        {...spoken}
        base={base}
      />
    );
  }
  return (
    <ButtonFrame
      component="Button"
      label={label}
      isLabelVisible
      icon={icon}
      variant={variant}
      size={resolvedSize}
      sizeStyle={
        glass !== undefined
          ? glass.sizeStyle
          : // A connected group's members take its control height.
            resolvedSize === 'md' && group === null
            ? isAndroid()
              ? s.mdAndroid
              : s.mdButton
            : s.size[resolvedSize]
      }
      {...(glass !== undefined ? {surface: glass} : null)}
      elevation={elevation}
      isLoading={isLoading}
      isInterruptible={isInterruptible}
      isDisabled={isDisabled}
      width={width}
      tooltip={tooltip}
      onClick={onClick}
      href={href}
      {...spoken}
      {...(isPressed !== undefined
        ? {toggle: {isPressed, onPressedChange, pressedIcon: undefined}}
        : null)}
      {...(ariaExpanded !== undefined ? {expanded: ariaExpanded} : null)}
      {...(ariaHasPopup !== undefined ? {popup: ariaHasPopup} : null)}
      base={base}
    />
  );
}
// Words in a row's end slot (Item stacks them under the label at large text).
markWordContent(Button);
