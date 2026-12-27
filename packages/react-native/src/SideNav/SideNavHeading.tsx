// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SideNavHeading — the product, suite or account heading at the top of a SideNav (core SideNavHeading).
 * @input heading, icon, headingHref, superheading, superheadingHref, subheading, subheadingHref, menu,
 *   headerEndContent; id/isHidden
 * @output A row: icon · superheading / heading (role header) / subheading · end content · chevron. Lines with an href
 *   are links. With `menu` and no links, the whole row opens the menu; with links, a chevron button beside them does
 *   (core's interaction boundary: a press never both navigates and opens). In a collapsed rail, only the icon (or the
 *   heading's first letter) shows; the words stay for screen readers. Each line is one line (ellipsized); at large text
 *   sizes (useStackAtLargeText) up to two.
 * @position SideNav's `header` slot
 * RN/system control: React Native `Pressable` for links and the row; the menu is B09 Popover (anchored below, a bottom
 *   sheet on a compact screen), the chevron button B03 IconButton. No system navigation-header control fits.
 * Close: the menu content gets NavHeadingCloseContext (core's close injection), so a
 *   NavHeadingMenu row closes the popover on selection; other content does not close it, as in core.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance, TextStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {isAcceptedHref} from '../internal/href';
import {useOpenURL} from '../internal/link';
import {NavHeadingCloseContext} from '../internal/navHeadingClose';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {Popover} from '../Popover/Popover';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {isPresent, useSideNavContext} from './internal/context';
import type {SideNavHeadingCoreProps} from './SideNavHeading.contract';
import {
  SIDE_NAV_HEADING_ICON_SLOT,
  useSideNavHeadingStyles,
} from './SideNavHeading.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {withInspectRef} from '../platform/inspect/registry';

export type SideNavHeadingProps = SideNavHeadingCoreProps & RNBaseProps;

export function SideNavHeading({
  heading,
  icon,
  headingHref,
  superheading,
  superheadingHref,
  subheading,
  subheadingHref,
  menu,
  headerEndContent,
  ...base
}: SideNavHeadingProps): React.JSX.Element {
  useInspectable('SideNavHeading', base);
  const s = useSideNavHeadingStyles();
  const a = useAstryx();
  const strings = useStrings();
  const nav = useSideNavContext();
  const isRail = nav?.isCollapsed === true;
  const [isMenuOpen, setMenuOpen] = React.useState(false);
  const rowRef = React.useRef<HostInstance>(null);
  const rowSlop = useHitSlop(rowRef);
  useTargetAudit(rowRef, {
    component: 'SideNavHeading',
    part: 'menu-trigger',
    ...(rowSlop ? {hitSlop: rowSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);

  const hasMenu = isPresent(menu);
  const hasLinks = [headingHref, superheadingHref, subheadingHref].some(
    href => href !== undefined && isAcceptedHref(href),
  );
  const rowOpensMenu = hasMenu && !hasLinks;
  const fullName = composeLabel(strings, [superheading, heading, subheading]);

  const iconBox = isPresent(icon) ? (
    <SlotSizeContext.Provider value={SIDE_NAV_HEADING_ICON_SLOT}>
      <View style={s.icon}>{icon}</View>
    </SlotSizeContext.Provider>
  ) : isRail ? (
    <RNText
      style={s.initial}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      {...textRamp('label')}>
      {Array.from(heading)[0] ?? ''}
    </RNText>
  ) : null;

  const texts = isRail ? (
    <VisuallyHidden>{fullName}</VisuallyHidden>
  ) : (
    <View style={s.texts}>
      {superheading !== undefined ? (
        <Line
          words={superheading}
          href={rowOpensMenu ? undefined : superheadingHref}
          style={s.minor}
          type="supporting"
        />
      ) : null}
      <Line
        words={heading}
        href={rowOpensMenu ? undefined : headingHref}
        style={s.heading}
        type="large"
        isHeading={!rowOpensMenu}
      />
      {subheading !== undefined ? (
        <Line
          words={subheading}
          href={rowOpensMenu ? undefined : subheadingHref}
          style={s.minor}
          type="supporting"
        />
      ) : null}
    </View>
  );
  const end =
    !isRail && isPresent(headerEndContent) ? (
      <View style={s.end}>{headerEndContent}</View>
    ) : null;
  const closeMenu = React.useMemo(
    () => ({closeMenu: () => setMenuOpen(false)}),
    [],
  );
  const menuContent = (
    <NavHeadingCloseContext.Provider value={closeMenu}>
      <View {...(base.id !== undefined ? {testID: `${base.id}-menu`} : null)}>
        {menu}
      </View>
    </NavHeadingCloseContext.Provider>
  );
  const popoverProps = {
    isOpen: isMenuOpen,
    onOpenChange: setMenuOpen,
    label: heading,
    placement: 'below' as const,
    alignment: 'start' as const,
    presentation: 'adaptive' as const,
    content: menuContent,
  };
  const baseProps = baseTargetProps(base);

  if (rowOpensMenu) {
    return (
      <Popover {...popoverProps}>
        <Pressable
          {...baseProps}
          ref={withInspectRef(baseProps, rowRef)}
          hitSlop={rowSlop}
          onPress={() => undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          android_ripple={feedback.androidRipple}
          accessibilityRole="button"
          accessibilityLabel={fullName}
          accessibilityState={{expanded: isMenuOpen}}
          style={[
            s.root,
            isRail && s.rail,
            isFocused && s.focusRing,
            baseProps.style,
          ]}>
          {state => (
            <>
              {iconBox}
              {texts}
              {end}
              {isRail ? null : (
                <SurroundingText color={s.minor.color}>
                  <Icon icon="chevronDown" size="sm" />
                </SurroundingText>
              )}
              {feedback.overlay(state)}
            </>
          )}
        </Pressable>
      </Popover>
    );
  }
  return (
    <View
      accessible={false}
      {...baseProps}
      style={[s.root, isRail && s.rail, baseProps.style]}>
      {iconBox}
      {texts}
      {end}
      {hasMenu && !isRail ? (
        <Popover {...popoverProps}>
          <IconButton
            label={heading}
            icon="chevronDown"
            variant="ghost"
            size="sm"
            {...(base.id !== undefined ? {id: `${base.id}-menu-button`} : null)}
          />
        </Popover>
      ) : null}
    </View>
  );
}
SideNavHeading.astryxPart = 'SideNavHeading';

/** One line of the heading: a link when it has an accepted href, else words (the heading line reads as a header). */
function Line({
  words,
  href,
  style,
  type,
  isHeading = false,
}: {
  words: string;
  href: string | undefined;
  style: TextStyle;
  type: 'large' | 'supporting';
  isHeading?: boolean;
}): React.JSX.Element {
  const s = useSideNavHeadingStyles();
  const a = useAstryx();
  const strings = useStrings();
  const openURL = useOpenURL();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'SideNavHeading',
    part: 'link',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.inner);
  const accepted = href !== undefined && isAcceptedHref(href);
  // One line, as core; at large text sizes (AX1 and above) two, so a product name is not cut to "Acme Co…" in the
  // fixed-width column (upstream-gaps G56).
  const lines = useStackAtLargeText() ? 2 : 1;
  const text = (underline: boolean) => (
    <RNText
      style={[style, underline && s.underline]}
      numberOfLines={lines}
      ellipsizeMode="tail"
      {...textRamp(type)}
      {...(isHeading && !accepted
        ? {accessibilityRole: 'header' as const}
        : null)}>
      {words}
    </RNText>
  );
  if (!accepted) {
    return text(false);
  }
  return (
    <Pressable
      ref={ref}
      hitSlop={hitSlop}
      onPress={() => openURL(href)}
      android_ripple={feedback.androidRipple}
      accessibilityRole="link"
      accessibilityLabel={composeLabel(strings, [words])}
      style={s.link}>
      {state => (
        <>
          {text(state.pressed)}
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
