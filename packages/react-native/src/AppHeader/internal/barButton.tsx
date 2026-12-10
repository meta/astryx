// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BarButton — a header or toolbar button on the chrome glass, as iOS 26's bar button items.
 * @input the bar item data: type ("button", "menu"), icon, label, accessibilityLabel, onClick or menu (+ menuTitle),
 *   prominent, sharesBackground, hidesSharedBackground, badge ("dot" or a count), badgeLabel, isSelected, isDisabled;
 *   drawnSize ("regular", "compact"); id/isHidden
 * @output iOS: the whole 44 pt target takes the touch; centred in it a 44 pt (`regular`) or 36 pt (`compact`) glass
 *   circle with the 20 pt glyph inside the glass (interactive glass responds to the press where the platform has its
 *   GlassView), or a capsule with the words when there is no icon. Prominent: accent-tinted glass. Selected: the accent's
 *   tint. Inside a BarButtonGroup's shared capsule it draws no glass of its own. Android: Material 3's top app bar icon
 *   button (48 dp target, 40 dp state layer, 24 dp glyph, no glass). A button (or, with `menu`, a menu trigger with its
 *   expanded state) named by `accessibilityLabel` ?? `label`, a badge read as its value, the large content viewer on iOS.
 * @position a header's leading or trailing group (AppHeader, BarButtonGroup), a toolbar, any drawn bar
 * RN/system control: UIBarButtonItem exists only inside a UINavigationBar/UIToolbar the system draws; a drawn header
 *   needs a drawn button. The menu is the library's DropdownMenu with `presentation="auto"`: the system menu (UIMenu)
 *   where the platform's host exists, anchored to the whole 44 pt target (the drawing is centred in it, so a compact
 *   36 pt circle still opens its menu from the full target), else the drawn popover.
 * Composition: presses through the library's Pressable; the glass is GlassSurface; the same item data maps onto the
 *   system bars' items (`chromeToSystemBars`).
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {EN_US_STRINGS, useStrings} from '../../i18n/strings';
import {formatNumber} from '../../i18n/numbers';
import {Icon} from '../../Icon/Icon';
import {Badge} from '../../Badge/Badge';
import {baseTargetProps} from '../../internal/base';
import {IconFrameContext} from '../../internal/iconFrame';
import {LargeContentGlyph} from '../../internal/largeContent';
import {BarTintContext} from '../../internal/barTint';
import {SurroundingText} from '../../internal/surroundingText';
import {
  GlassSurface,
  useGlassPaint,
} from '../../platform/capabilities/GlassSurface';
import {isIOS} from '../../platform/constants';
import {pressHandler} from '../../internal/pressProps';
import {textRamp} from '../../theme/typography';
import type {ColorValue as TokenColor} from '../../theme/generated/Tokens';
import {useAstryx} from '../../theme/useAstryx';
import type {
  BarButtonCoreProps,
  BarButtonItemBase,
  BarButtonKind,
} from '../../BarButton/BarButton.contract';
import {
  BAR_COMPACT,
  BAR_GLYPH,
  BAR_TARGET,
  M3_GLYPH,
  M3_STATE_LAYER,
  useBarButtonStyles,
} from '../../BarButton/BarButton.styles';
import {BarTarget, HiddenWrapper} from '../../BarButton/internal/target';

export type BarButtonProps = BarButtonCoreProps & BarButtonKind & RNBaseProps;

/** Set by BarButtonGroup around the buttons of one shared capsule: they draw no glass of their own. */
export const BarButtonSharedContext = React.createContext(false);
BarButtonSharedContext.displayName = 'AstryxBarButtonSharedContext';

/** The badge's words: its own, else the catalog word for new (a dot) or the count, formatted for `locale` (1,000). */
export function barButtonBadgeWords(
  item: Pick<BarButtonItemBase, 'badge' | 'badgeLabel'>,
  newWord: string,
  locale: string = EN_US_STRINGS.locale,
): string | undefined {
  if (item.badge === undefined) return undefined;
  return (
    item.badgeLabel ??
    (item.badge === 'dot' ? newWord : formatNumber(locale, item.badge))
  );
}

/** The bar button AppHeader draws for its bar items (the deprecated BarButton is this component under its old name). */
export function BarButtonView(props: BarButtonProps): React.JSX.Element | null {
  const {
    type,
    icon,
    label,
    accessibilityLabel,
    prominent = false,
    hidesSharedBackground = false,
    badge,
    badgeLabel,
    isSelected = false,
    isDisabled = false,
    hidden = false,
    drawnSize = 'regular',
    ...rest
  } = props;
  const {
    onClick: onClickProp,
    onPress,
    menu,
    menuTitle,
    ...base
  } = rest as typeof rest & {
    onClick?: () => void;
    onPress?: () => void;
    menu?: BarButtonCoreProps['menu'];
    menuTitle?: string;
  };
  const onClick = pressHandler(onPress, onClickProp);
  const s = useBarButtonStyles();
  const a = useAstryx();
  const strings = useStrings();
  const ios = isIOS();
  const isShared = React.useContext(BarButtonSharedContext);
  const paintState = useGlassPaint();
  const id = base.id;
  const name =
    accessibilityLabel !== undefined && accessibilityLabel !== ''
      ? accessibilityLabel
      : label;
  const value = barButtonBadgeWords(
    {
      ...(badge !== undefined ? {badge} : null),
      ...(badgeLabel !== undefined ? {badgeLabel} : null),
    },
    strings.badgeNew,
    strings.locale,
  );
  const drawn = drawnSize === 'compact' ? BAR_COMPACT : BAR_TARGET;

  // A bar's tint (the drawn default header's `headerTintColor`) colours a plain item's glyph and words.
  const tint = React.useContext(BarTintContext);
  const tinted = tint !== undefined && !prominent && !isSelected;
  // `inherit`: the glyph takes the colour SurroundingText publishes below (onAccent when prominent, else the tint).
  const iconInk =
    prominent || tinted ? 'inherit' : isSelected ? 'accent' : 'primary';
  const glyphNode =
    icon !== undefined ? (
      // The glyph is also the Large Content Viewer's image (iOS; BarTarget carries the viewer's title).
      <LargeContentGlyph>
        <IconFrameContext.Provider value={ios ? BAR_GLYPH : M3_GLYPH}>
          {badge === undefined ? (
            <Icon icon={icon} size={ios ? 'md' : 'lg'} color={iconInk} />
          ) : badge === 'dot' ? (
            <Badge isDot variant="info">
              <Icon icon={icon} size={ios ? 'md' : 'lg'} color={iconInk} />
            </Badge>
          ) : (
            <Badge count={badge} variant="info">
              <Icon icon={icon} size={ios ? 'md' : 'lg'} color={iconInk} />
            </Badge>
          )}
        </IconFrameContext.Provider>
      </LargeContentGlyph>
    ) : (
      <RNText
        style={[
          s.words,
          prominent && s.prominentWords,
          isSelected && !prominent && s.accentWords,
          tinted && {color: tint},
          a.isShowBorders && s.underlinedWords,
        ]}
        numberOfLines={1}
        {...textRamp('label')}>
        {label}
      </RNText>
    );
  // `inherit` ink (prominent): the glyph takes the surrounding text colour, onAccent.
  const glyph = prominent ? (
    <SurroundingText color={a.tokens.color.onAccent}>
      {glyphNode}
    </SurroundingText>
  ) : tinted ? (
    <SurroundingText color={tint as TokenColor}>{glyphNode}</SurroundingText>
  ) : (
    glyphNode
  );
  const shape =
    icon !== undefined
      ? drawnSize === 'compact'
        ? s.compact
        : s.regular
      : [s.capsule, {height: drawn, borderRadius: drawn / 2}];

  const face = () => {
    if (!ios) {
      // Material 3: a state layer (the ripple), a filled circle when prominent.
      return (
        <View
          style={[
            icon !== undefined ? s.m3StateLayer : s.m3Words,
            prominent && s.prominentFill,
            isSelected && !prominent && s.selected,
          ]}>
          {glyph}
        </View>
      );
    }
    const ownsGlass = !isShared && !hidesSharedBackground && !isSelected;
    if (!ownsGlass) {
      return (
        <View style={[s.drawing, shape, isSelected && s.selected]}>
          {glyph}
        </View>
      );
    }
    return (
      <GlassSurface
        paintState={paintState}
        isInteractive
        cornerRadius="capsule"
        {...(prominent ? {tint: a.tokens.color.accent} : null)}
        {...(prominent &&
        paintState.paint !== 'glass' &&
        paintState.paint !== 'native'
          ? {fill: a.tokens.color.accent}
          : null)}
        style={[s.drawing, shape]}
        {...(id !== undefined ? {testID: `${id}-glass`} : null)}>
        {glyph}
      </GlassSurface>
    );
  };

  const baseProps = baseTargetProps(base);
  // A hidden item is left out of the bar (as a system bar removes it).
  if (hidden) return null;
  return (
    <HiddenWrapper
      hidden={baseProps.accessibilityElementsHidden === true}
      style={baseProps.style}
      hostRef={baseProps.ref}>
      <BarTarget
        drawnSide={ios ? drawn : M3_STATE_LAYER}
        onClick={onClick}
        menu={
          type === 'menu' && menu !== undefined
            ? {items: menu, title: menuTitle}
            : undefined
        }
        label={name}
        value={value}
        isSelected={isSelected}
        isDisabled={isDisabled}
        largeContentTitle={label}
        id={id}
        nativeID={baseProps.nativeID}
        // Its own glass or the shared capsule's, when that is the platform's interactive glass.
        hasGlassResponse={
          ios &&
          paintState.paint === 'glass' &&
          !hidesSharedBackground &&
          !isSelected
        }>
        {face()}
      </BarTarget>
    </HiddenWrapper>
  );
}

BarButtonView.astryxPart = 'BarButton';
