// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SideNav — the side-bar navigation column of an app (core SideNav).
 * @input header, topContent, children, footer, footerIcons, collapsible; id/isHidden
 * @output A column: header (stays put), top content, the scrolling list of sections and items, footer, and the footer
 *   icon row (controls default to `sm`; the built-in collapse toggle at its end). Collapsed, it narrows to an icon
 *   rail: items show their icons, sections their hairline, the heading its icon.
 * @position AppShell's `sideNav` slot (inline on a wide window, in the mobile drawer below its breakpoint), or beside
 *   the content of a tablet-width screen
 * RN/system control: none fits: UISplitViewController's sidebar and Material's NavigationDrawer / NavigationRail are
 *   navigation containers RN core does not bridge. A `View` column with an RN `ScrollView` for the list.
 * Width: core's default 260 dp, the rail one touch target wide; inside AppShell's mobile drawer it fills the drawer
 *   and never collapses (the drawer is the phone's answer to a side bar). resizable is web-only (no drag handle).
 * Composition: SideNavContext gives the parts the collapsed state; SlotSizeContext sizes the
 *   footer icon row; collapse follows `collapsible` (controlled or uncontrolled; `{}` stands for core's `true`).
 */
import React from 'react';
import {ScrollView, View} from 'react-native';
import {useAppShell} from '../AppShell/internal/context';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {SlotSizeContext} from '../internal/size';
import {
  isPresent,
  SideNavContext,
  useCollapseState,
  type SideNavContextValue,
} from './internal/context';
import type {SideNavCoreProps} from './SideNav.contract';
import {SIDE_NAV_FOOTER_SLOT, useSideNavStyles} from './SideNav.styles';
import {SideNavCollapseButton} from './SideNavCollapseButton';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';

export type SideNavProps = SideNavCoreProps & RNBaseProps;

export function SideNav({
  header,
  topContent,
  children,
  footer,
  footerIcons,
  collapsible,
  ...base
}: SideNavProps): React.JSX.Element {
  useInspectable('SideNav', base);
  const s = useSideNavStyles();
  const shell = useAppShell();
  const inDrawer = shell !== null && shell.isMobile && shell.hasMobileNav;
  const collapse = useCollapseState(collapsible);
  const isCollapsed =
    collapse.isCollapsed && collapsible !== undefined && !inDrawer;
  const hasButton =
    collapsible !== undefined && collapsible.hasButton !== false && !inDrawer;
  const context = React.useMemo<SideNavContextValue>(
    () => ({
      isCollapsed,
      setCollapsed: collapse.setCollapsed,
      buttonLabel: collapsible?.buttonLabel,
    }),
    [isCollapsed, collapse.setCollapsed, collapsible?.buttonLabel],
  );
  const id = base.id;
  const zone = (name: string) =>
    id !== undefined ? {testID: `${id}-${name}`} : null;
  const baseProps = baseTargetProps(base);
  return (
    <SideNavContext.Provider value={context}>
      <View
        {...baseProps}
        style={[
          s.root,
          inDrawer
            ? s.width.drawer
            : isCollapsed
              ? s.width.collapsed
              : s.width.expanded,
          baseProps.style,
        ]}>
        {isPresent(header) ? (
          <View style={s.header} {...zone('header')}>
            {header}
          </View>
        ) : null}
        {isPresent(topContent) ? (
          <View
            style={[s.top, isPresent(header) && s.topAfterHeader]}
            {...zone('top')}>
            {topContent}
          </View>
        ) : null}
        <ScrollView
          {...KEYBOARD_PERSIST_TAPS}
          style={s.scroll}
          contentContainerStyle={[
            s.list,
            !isPresent(header) && !isPresent(topContent) && s.listOpenTop,
            !isPresent(footer) &&
              !isPresent(footerIcons) &&
              !hasButton &&
              s.listOpenBottom,
          ]}
          {...zone('list')}>
          {children}
        </ScrollView>
        {isPresent(footer) ? (
          <View style={s.footer} {...zone('footer')}>
            {footer}
          </View>
        ) : null}
        {isPresent(footerIcons) || hasButton ? (
          <View
            style={[
              s.footerIcons,
              isCollapsed && s.footerIconsCollapsed,
              isPresent(footer) && s.footerIconsAfterFooter,
            ]}
            {...zone('footer-icons')}>
            <SlotSizeContext.Provider value={SIDE_NAV_FOOTER_SLOT}>
              {footerIcons}
              {hasButton ? (
                <>
                  {isCollapsed ? null : <View style={s.footerSpacer} />}
                  <SideNavCollapseButton
                    {...(id !== undefined ? {id: `${id}-collapse`} : null)}
                  />
                </>
              ) : null}
            </SlotSizeContext.Provider>
          </View>
        ) : null}
      </View>
    </SideNavContext.Provider>
  );
}
