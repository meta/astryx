// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavMegaMenuItem — one destination or action in a TopNavMegaMenu (core TopNavMegaMenuItem).
 * @input title, description, icon, href, onClick; id/isHidden
 * @output One press target read as one element (role link with an accepted href, else button; named by title +
 *   description), a decorative icon, title and description; laid out as a grid tile in the bar's panel, a full row in the
 *   compact sheet and in MobileNav's drawer (core's render mode context)
 * @position TopNavMegaMenu `items`
 * RN/system control: React Native `Pressable`; no system row fits a rich menu tile. B12's MenuRow was considered: it reads
 *   as a menu item and draws a menu row's density, while the mega panel is a navigation panel of links, not a menu.
 * Activation: onClick, then an accepted href through the app's opener (LinkProvider; a rejected href opens nothing), then
 *   the mega menu closes (in MobileNav's drawer, the drawer closes).
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {isAcceptedHref} from '../internal/href';
import {useOpenURL} from '../internal/link';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {useMegaMenu, useNavRenderMode} from './internal/context';
import {NAV_ITEM_ICON_SLOT} from './TopNavItem.styles';
import type {TopNavMegaMenuItemCoreProps} from './TopNavMegaMenuItem.contract';
import {useTopNavMegaMenuItemStyles} from './TopNavMegaMenuItem.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {withInspectRef} from '../platform/inspect/registry';

export type TopNavMegaMenuItemProps = TopNavMegaMenuItemCoreProps & RNBaseProps;

export function TopNavMegaMenuItem({
  title,
  description,
  icon,
  href,
  onClick: onClickProp,
  onPress,
  ...base
}: TopNavMegaMenuItemProps): React.JSX.Element {
  useInspectable('TopNavMegaMenuItem', base);
  const onClick = pressHandler(onPress, onClickProp);
  const s = useTopNavMegaMenuItemStyles();
  const a = useAstryx();
  const strings = useStrings();
  const mega = useMegaMenu();
  const renderMode = useNavRenderMode();
  const openURL = useOpenURL();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'TopNavMegaMenuItem',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);
  const accepted = href !== undefined && isAcceptedHref(href);
  const layout =
    mega?.layout ?? (renderMode.mode === 'drawer' ? 'drawer' : 'list');
  const hasDescription = description !== undefined && description !== '';
  const baseProps = baseTargetProps(base);
  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={() => {
        onClick?.();
        if (accepted) {
          openURL(href);
        }
        mega?.close();
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      android_ripple={feedback.androidRipple}
      accessible
      accessibilityRole={accepted ? 'link' : 'button'}
      accessibilityLabel={composeLabel(strings, [
        title,
        hasDescription && description,
      ])}
      style={[
        s.root,
        s.layout[layout],
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {state => (
        <>
          {icon !== undefined ? (
            <SlotSizeContext.Provider value={NAV_ITEM_ICON_SLOT}>
              <SurroundingText color={s.icon.color}>
                <View style={s.icon}>
                  <Icon icon={icon} color="inherit" />
                </View>
              </SurroundingText>
            </SlotSizeContext.Provider>
          ) : null}
          <View style={s.words}>
            <RNText style={s.title} {...textRamp('label')}>
              {title}
            </RNText>
            {hasDescription ? (
              <RNText style={s.description} {...textRamp('supporting')}>
                {description}
              </RNText>
            ) : null}
          </View>
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
TopNavMegaMenuItem.astryxPart = 'TopNavMegaMenuItem';
