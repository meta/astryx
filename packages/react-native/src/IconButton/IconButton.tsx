// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * IconButton — an icon-only action named by its label (core IconButton).
 * @input label (the accessible name, not shown), icon (a shared icon name or a React element), variant, size, elevation,
 *   width, isLoading, isInterruptible, isDisabled, tooltip, onClick, href; library additions (gap wave 3): isPressed,
 *   onPressedChange, pressedIcon (core ToggleButton's names) and size `xl`; library additions (gap wave 4): count,
 *   countLabel, isCountVisible, hint; Showcase icon-button audit: surface ("glass"); the web's aria-expanded and
 *   aria-haspopup (a menu or popover trigger); id/isHidden
 * @output a square Pressable with the icon; role button (link with href), busy/disabled states; with `isPressed` a toggle
 *   button (iOS togglebutton `checked`, Android button `selected`), ToggleButton's pressed fill and the pressed icon
 * @position toolbars, rows, compact areas, engagement rows (Like, Save) and media transport rows (`xl`); `size` follows
 *   an owner's slot size when not given
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: React Native `Pressable` (as Button; RN's `Button` cannot draw an icon or carry the theme).
 * Composition: the same engine as Button; the icon stays decorative and the
 * label names the control (A §4.4). Add a tooltip: on touch it is a long press and the accessibility hint.
 * Count (engagement rows): a number drawn beside the glyph in the label type with tabular figures, inside the same press
 *   target, and read after the label ("Like, 12"); zero or undefined draws none. `countLabel` replaces the drawn and
 *   spoken words (a compact "1.2K"). Core has no count on IconButton; a row of them is core Toolbar.
 * Glass (`surface="glass"`): the platform's floating-control look for a button over content or media —
 *   a circle at least the touch target (44 pt; `xl` 48 pt, a bottom or over-media control) on the platform's glass
 *   material whatever the app's default surface paint (`useSurfaceMaterial({material: 'material', variant: 'glass'})`:
 *   UIKit's glass with the platform engine, a translucent fill
 *   without one, the opaque surface with a hairline under Reduce Transparency), interactive (the material's own press
 *   response where the engine has it), with the variant's meaning as ink: `primary` tints the glass with the accent
 *   (onAccent glyph), `destructive` draws the error glyph, the others the primary text colour. Inside a `MediaTheme
 *   mode="dark"` (over a photo or video) the glass and glyph turn dark and light, as Photos' viewer does. Place it with
 *   `useFloatingInsets()` (16 pt from the side edges in a top bar; concentric with the display corner at the bottom).
 */
import React from 'react';
import {BarContentContext} from '../internal/barContent';
import {isIOS} from '../platform/constants';
import {ButtonFrame} from '../Button/internal/ButtonFrame';
import {useGlassSurface} from './internal/glass';
import {mutedSurface} from './internal/muted';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {useSlotSize} from '../internal/size';
import {useAstryx} from '../theme/useAstryx';
import type {IconButtonCoreProps} from './IconButton.contract';
import {
  ICON_BUTTON_XL_GLYPH_DP,
  useIconButtonStyles,
} from './IconButton.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {ICON_SIZE_DP} from '../Icon/Icon.styles';

export type IconButtonProps = IconButtonCoreProps & RNBaseProps;

/**
 * Inside an AppHeader's bar (content the header hosts as a view) the button draws the bar's look, through the header's
 * context; elsewhere its own.
 */
export function IconButton({...props}: IconButtonProps): React.JSX.Element {
  useInspectable('IconButton', props, props.variant ?? 'secondary', props.size);
  const bar = React.useContext(BarContentContext);
  return bar !== null ? bar.iconButton(props) : <IconButtonBody {...props} />;
}

function IconButtonBody({
  label,
  icon,
  variant = 'secondary',
  size,
  elevation = 'none',
  isLoading = false,
  isDisabled = false,
  tooltip,
  onClick: onClickProp,
  onPress,
  isInterruptible = false,
  width,
  href,
  isPressed,
  onPressedChange,
  pressedIcon,
  count,
  countLabel,
  surface = 'default',
  isCountVisible = true,
  hint: hintProp,
  accessibilityLabel,
  accessibilityHint,
  'aria-expanded': ariaExpanded,
  'aria-haspopup': ariaHasPopup,
  ...base
}: IconButtonProps): React.JSX.Element {
  const onClick = pressHandler(onPress, onClickProp);
  // `accessibilityHint` is React Native's name for `hint`; it wins when both are given.
  const hint =
    accessibilityHint !== undefined && accessibilityHint !== ''
      ? accessibilityHint
      : hintProp;
  const s = useIconButtonStyles();
  const a = useAstryx();
  const strings = useStrings();
  const countText =
    count !== undefined && count !== 0
      ? (countLabel ?? formatNumber(strings, count))
      : undefined;
  // An owner's slot size is one of core's three; `xl` is only ever given explicitly.
  const slotSize = useSlotSize(size === 'xl' ? undefined : size, 'md');
  const resolvedSize = size === 'xl' ? 'xl' : slotSize;
  const isXl = resolvedSize === 'xl';
  const glass = useGlassSurface(
    surface === 'glass',
    variant,
    resolvedSize,
    base.id,
  );
  // `surface="muted"`: a 30 pt filled circle with a 16 pt glyph (internal/muted); fixed on iOS like glass.
  const muted = surface === 'muted' ? mutedSurface(a) : undefined;
  const spokenName =
    accessibilityLabel !== undefined && accessibilityLabel !== ''
      ? accessibilityLabel
      : label;
  // iOS: a glass circle keeps one size at every text size (the system's glass buttons), its glyph too, and shows the large
  // content viewer; Android grows both with the text.
  const isGlassFixed = glass !== undefined && isIOS();
  const glassScale = (dp: number) => (isGlassFixed ? dp : a.scaled(dp));
  return (
    <ButtonFrame
      component="IconButton"
      label={label}
      isLabelVisible={false}
      icon={icon}
      variant={variant}
      // `xl` reads lg's ink, spinner and theme overrides; its square and glyph are its own.
      size={isXl ? 'lg' : resolvedSize}
      sizeStyle={
        muted !== undefined
          ? muted.surface.sizeStyle
          : glass !== undefined
            ? glass.sizeStyle
            : countText !== undefined && isCountVisible
              ? s.counted[resolvedSize]
              : s.size[resolvedSize]
      }
      {...(countText !== undefined ? {countText, isCountVisible} : null)}
      {...(hint !== undefined && hint !== '' ? {hint} : null)}
      {...(accessibilityLabel !== undefined && accessibilityLabel !== ''
        ? {name: accessibilityLabel}
        : null)}
      {...(muted !== undefined
        ? {
            iconFrame: muted.glyph,
            surface: muted.surface,
            ...(isIOS() ? {largeContentTitle: spokenName} : null),
          }
        : glass !== undefined
          ? {
              iconFrame:
                glass.glyphFrame ??
                glassScale(
                  isXl
                    ? ICON_SIZE_DP.lg
                    : resolvedSize === 'lg'
                      ? ICON_BUTTON_XL_GLYPH_DP
                      : ICON_SIZE_DP.md,
                ),
              surface: glass,
              ...(isGlassFixed
                ? {
                    largeContentTitle:
                      accessibilityLabel !== undefined &&
                      accessibilityLabel !== ''
                        ? accessibilityLabel
                        : label,
                  }
                : null),
            }
          : isXl
            ? {iconFrame: a.scaled(ICON_BUTTON_XL_GLYPH_DP)}
            : null)}
      {...(isPressed !== undefined
        ? {toggle: {isPressed, onPressedChange, pressedIcon}}
        : null)}
      {...(ariaExpanded !== undefined ? {expanded: ariaExpanded} : null)}
      {...(ariaHasPopup !== undefined ? {popup: ariaHasPopup} : null)}
      elevation={elevation}
      isLoading={isLoading}
      isInterruptible={isInterruptible}
      isDisabled={isDisabled}
      width={width}
      tooltip={tooltip}
      onClick={onClick}
      href={href}
      base={base}
    />
  );
}
