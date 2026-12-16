// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatComposerDrawer — the collapsible panel above the composer input: attachments, context chips (core ChatComposerDrawer).
 * @input children, count (enables collapsing), label ("Items"), collapsedSummary, isCollapsed + onCollapsedChange (or
 *   defaultIsCollapsed); id/isHidden on the panel
 * @output a panel at the top of the composer body: with `count`, a disclosure row (count Badge + label, or the caller's
 *   summary) that collapses and expands the items; without it, the items alone
 * @position ChatComposer's drawer slot
 * RN/system control: `View`s, B03 Badge, and an RN `Pressable` disclosure (role button, expanded
 *   state, floor via useHitSlop, audited). B09 Drawer/BottomSheet were considered and not used: core's drawer is an
 *   in-place panel inside the composer, not a modal sheet; a sheet would hide the composer it belongs to.
 * Accessibility: the toggle is named "<count>, <label>" with the expanded state (core names it from label); items keep
 *   their own elements.
 * Composition: children are drawn as given (B08 Token, Thumbnail …); plain words take the supporting style.
 */
import React from 'react';
import {Text, View} from 'react-native';
import {Badge} from '../Badge/Badge';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {textRamp} from '../theme/typography';
import {
  CHAT_COMPOSER_DRAWER_CONTRACT,
  type ChatComposerDrawerCoreProps,
} from './ChatComposerDrawer.contract';
import {
  CHAT_DRAWER_BADGE_VARIANT,
  useChatComposerDrawerStyles,
} from './ChatComposerDrawer.styles';
import {isRenderable} from './internal/context';
import {Disclosure} from './internal/Disclosure';
import {SlotText} from './internal/slotText';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ChatComposerDrawerProps = ChatComposerDrawerCoreProps & RNBaseProps;

const DEFAULT_LABEL = String(
  CHAT_COMPOSER_DRAWER_CONTRACT.core.label?.default ?? '',
);

export function ChatComposerDrawer({
  children,
  count,
  label,
  collapsedSummary,
  isCollapsed,
  defaultIsCollapsed = false,
  onCollapsedChange,
  ...base
}: ChatComposerDrawerProps): React.JSX.Element {
  useInspectable('ChatComposerDrawer', base);
  const s = useChatComposerDrawerStyles();
  const strings = useStrings();
  useControlledWarning('ChatComposerDrawer', {
    value: isCollapsed,
    onChange: onCollapsedChange,
    valueName: 'isCollapsed',
    onChangeName: 'onCollapsedChange',
  });
  const [ownCollapsed, setOwnCollapsed] = React.useState(defaultIsCollapsed);
  const isCollapsible = count !== undefined;
  const collapsed = isCollapsible && (isCollapsed ?? ownCollapsed);
  const words = label !== undefined && label !== '' ? label : DEFAULT_LABEL;
  const toggle = () => {
    const next = !collapsed;
    if (isCollapsed === undefined) {
      setOwnCollapsed(next);
    }
    onCollapsedChange?.(next);
  };
  const baseProps = baseTargetProps(base);
  const summary =
    collapsed && isRenderable(collapsedSummary) ? (
      collapsedSummary
    ) : count !== undefined ? (
      <>
        <Badge
          label={formatNumber(strings, count)}
          variant={CHAT_DRAWER_BADGE_VARIANT}
        />
        <Text style={s.label} {...textRamp('body')}>
          {words}
        </Text>
      </>
    ) : null;
  return (
    <View {...baseProps} style={[s.root, baseProps.style]}>
      {count !== undefined ? (
        <Disclosure
          label={composeLabel(strings, [formatNumber(strings, count), words])}
          isExpanded={!collapsed}
          onToggle={toggle}
          component="ChatComposerDrawer"
          part="toggle">
          {summary}
        </Disclosure>
      ) : null}
      {collapsed ? null : (
        <View style={s.items}>
          <SlotText node={children} style={s.label} ramp="body" />
        </View>
      )}
    </View>
  );
}

ChatComposerDrawer.astryxPart = 'ChatComposerDrawer';
